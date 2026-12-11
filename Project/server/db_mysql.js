import bcrypt from 'bcryptjs';
import { testConnection, withTransaction, query, allowJsonFallback } from './mysql_pool.js';
import { db as fallbackStore } from './db.js';

class MySQLDataService {
  constructor() {
    this.isMySQLActive = false;
    this.lastHealth = null;
    this.lastProbeTime = 0;
  }

  /**
   * Genuine health check verifying communication with MySQL 8.0
   */
  async checkHealth() {
    const health = await testConnection();
    this.lastHealth = health;
    this.lastProbeTime = Date.now();
    this.isMySQLActive = Boolean(health.connected);
    return health;
  }

  /**
   * Handles MySQL operation failures transparently without silently dropping writes
   */
  _handleDbFailure(err, operationName) {
    console.warn(`[MySQL ${operationName} error]:`, err.message);
    if (
      err.code === 'ECONNREFUSED' ||
      err.code === 'PROTOCOL_CONNECTION_LOST' ||
      err.code === 'ER_ACCESS_DENIED_ERROR' ||
      err.code === 'ER_BAD_DB_ERROR'
    ) {
      this.isMySQLActive = false;
    }
    if (!allowJsonFallback) {
      const structured = new Error(`MySQL storage unavailable during ${operationName}: ${err.message}`);
      structured.code = err.code || 'STORAGE_UNAVAILABLE';
      throw structured;
    }
  }

  _assertFallbackAllowed(operationName) {
    if (!allowJsonFallback) {
      const err = new Error(
        `MySQL database is unavailable during ${operationName} and JSON fallback is disabled (set ALLOW_JSON_FALLBACK=true only for offline dev).`
      );
      err.code = 'STORAGE_UNAVAILABLE';
      throw err;
    }
  }

  /**
   * Returns current active storage mode for diagnostics
   */
  getStorageMode() {
    if (this.isMySQLActive) return 'mysql_connected';
    return allowJsonFallback ? 'json_fallback_active' : 'storage_unavailable';
  }

  // ── USER MANAGEMENT ─────────────────────────────────────────────
  async registerUser({ name, email, password, role = 'admin' }) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    if (this.isMySQLActive) {
      try {
        const res = await query(
          `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
          [name, email, passwordHash, role]
        );
        return { id: res.insertId, name, email, role };
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          throw new Error('An account with this email already exists');
        }
        this._handleDbFailure(err, 'registerUser');
      }
    }

    if (!allowJsonFallback) throw new Error('Database storage unavailable');
    if (fallbackStore.findUserByEmail(email)) {
      throw new Error('An account with this email already exists');
    }
    const created = fallbackStore.createUser({
      name,
      email,
      password_hash: passwordHash,
      role,
    });
    return { id: created.id, name: created.name, email: created.email, role: created.role };
  }

  async loginUser({ email, password }) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`SELECT * FROM users WHERE email = ? LIMIT 1`, [email]);
        if (rows.length === 0) return null;
        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return null;
        const { password_hash: _passwordHash, ...safeUser } = user;
        return safeUser;
      } catch (err) {
        this._handleDbFailure(err, 'loginUser');
      }
    }

    if (!allowJsonFallback) throw new Error('Database storage unavailable');
    const user = fallbackStore.findUserByEmail(email);
    if (!user || !user.password_hash) return null;
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) return null;
    const { password_hash: _passwordHash, ...safeUser } = user;
    return safeUser;
  }

  async getUserProfile(id) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`SELECT id, name, email, role, created_at FROM users WHERE id = ?`, [id]);
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'getUserProfile');
      }
    }

    if (!allowJsonFallback) this._assertFallbackAllowed('getUserProfile');
    const user = fallbackStore.findUserById(id);
    if (!user) return null;
    const { password_hash: _passwordHash, ...safeUser } = user;
    return safeUser;
  }

  // ── CAMPUS BUILDINGS ────────────────────────────────────────────
  async getBuildings() {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`
          SELECT b.*, 
            (SELECT a.activity_quantity FROM campus_activities a 
             WHERE a.building_id = b.id AND a.activity_category = 'electricity' 
             ORDER BY a.reporting_end_date DESC LIMIT 1) AS latest_electricity,
            (SELECT DATE_FORMAT(a.reporting_end_date, '%Y-%m') FROM campus_activities a 
             WHERE a.building_id = b.id AND a.activity_category = 'electricity' 
             ORDER BY a.reporting_end_date DESC LIMIT 1) AS latest_month
          FROM campus_buildings b 
          ORDER BY b.id ASC
        `);
        return rows;
      } catch (err) {
        this._handleDbFailure(err, 'getBuildings');
      }
    }
    this._assertFallbackAllowed('getBuildings');
    return fallbackStore.getBuildings();
  }

  async getBuilding(id) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`SELECT * FROM campus_buildings WHERE id = ?`, [id]);
        if (rows.length === 0) return null;
        const building = rows[0];

        const activities = await query(
          `SELECT * FROM campus_activities WHERE building_id = ? ORDER BY reporting_end_date ASC LIMIT 24`,
          [id]
        );
        const scores = await query(
          `SELECT * FROM sustainability_scores WHERE building_id = ? ORDER BY created_date DESC LIMIT 1`,
          [id]
        );

        const readings = activities
          .filter((a) => a.activity_category === 'electricity')
          .map((a) => ({
            id: a.id,
            building_id: building.id,
            month: String(a.reporting_end_date || '').slice(0, 7) || '2026-10',
            electricity_kwh: Number(a.activity_quantity || 0),
            natural_gas_therms: 0,
            water_gallons: 0,
            waste_tons: 0,
            recycled_tons: 0,
          }));

        return {
          building,
          activities,
          readings,
          sustainability_score: scores[0] || { green_score: building.sustainability_score },
        };
      } catch (err) {
        this._handleDbFailure(err, 'getBuilding');
      }
    }
    this._assertFallbackAllowed('getBuilding');
    return fallbackStore.getBuilding(id);
  }

  async getBuildingLatestReading(buildingId) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(
          `SELECT activity_quantity AS electricity_kwh, DATE_FORMAT(reporting_end_date, '%Y-%m') AS month
           FROM campus_activities
           WHERE building_id = ? AND activity_category = 'electricity'
           ORDER BY reporting_end_date DESC LIMIT 1`,
          [buildingId]
        );
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'getBuildingLatestReading');
      }
    }
    this._assertFallbackAllowed('getBuildingLatestReading');
    return fallbackStore.prepare('SELECT * FROM energy_readings WHERE building_id = ? ORDER BY month DESC LIMIT 1').get(buildingId);
  }

  async createBuilding(data) {
    if (this.isMySQLActive) {
      try {
        const res = await query(
          `INSERT INTO campus_buildings (name, type, occupants, area_sqft, floors, solar_panels, sustainability_score)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            data.name,
            data.type || 'academic',
            Number(data.occupants) || 500,
            Number(data.area_sqft) || 45000,
            Number(data.floors) || 3,
            Number(data.solar_panels) || 0,
            Number(data.sustainability_score) || 75.0,
          ]
        );
        return { id: res.insertId, ...data };
      } catch (err) {
        this._handleDbFailure(err, 'createBuilding');
      }
    }
    this._assertFallbackAllowed('createBuilding');
    return fallbackStore.createBuilding(data);
  }

  async updateBuilding(id, data) {
    if (this.isMySQLActive) {
      try {
        await query(
          `UPDATE campus_buildings SET name = COALESCE(?, name), type = COALESCE(?, type), 
           occupants = COALESCE(?, occupants), area_sqft = COALESCE(?, area_sqft), 
           floors = COALESCE(?, floors), solar_panels = COALESCE(?, solar_panels), 
           sustainability_score = COALESCE(?, sustainability_score)
           WHERE id = ?`,
          [
            data.name ?? null,
            data.type ?? null,
            data.occupants ?? null,
            data.area_sqft ?? null,
            data.floors ?? null,
            data.solar_panels ?? null,
            data.sustainability_score ?? null,
            id,
          ]
        );
        return this.getBuilding(id);
      } catch (err) {
        this._handleDbFailure(err, 'updateBuilding');
      }
    }
    this._assertFallbackAllowed('updateBuilding');
    return fallbackStore.updateBuilding(id, data);
  }

  async deleteBuilding(id) {
    if (this.isMySQLActive) {
      try {
        await query(`DELETE FROM campus_buildings WHERE id = ?`, [id]);
        return { success: true };
      } catch (err) {
        this._handleDbFailure(err, 'deleteBuilding');
      }
    }
    this._assertFallbackAllowed('deleteBuilding');
    return { success: fallbackStore.deleteBuilding(id) };
  }

  // ── CAMPUS ACTIVITIES (Electricity, Transport, Waste) ───────────
  async getActivities() {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`
          SELECT a.*, b.name AS building_name
          FROM campus_activities a
          LEFT JOIN campus_buildings b ON a.building_id = b.id
          ORDER BY a.created_at DESC
        `);
        return rows;
      } catch (err) {
        this._handleDbFailure(err, 'getActivities');
      }
    }
    this._assertFallbackAllowed('getActivities');
    return fallbackStore.getActivities();
  }

  async getActivity(id) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(
          `SELECT a.*, b.name AS building_name 
           FROM campus_activities a 
           LEFT JOIN campus_buildings b ON a.building_id = b.id 
           WHERE a.id = ?`,
          [id]
        );
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'getActivity');
      }
    }
    this._assertFallbackAllowed('getActivity');
    return fallbackStore.getActivity(id);
  }

  async saveActivity(activity) {
    if (this.isMySQLActive) {
      try {
        const buildingId = activity.electricity?.building_id || activity.building_id || null;
        const period = activity.reporting_period || new Date().toISOString().slice(0, 7);
        const startDate = `${period}-01`;
        const endDate = `${period}-28`;

        return await withTransaction(async (conn) => {
          let lastInsertId = null;

          if (activity.electricity?.consumption_kwh !== undefined) {
            const [res] = await conn.query(
              `INSERT INTO campus_activities 
               (building_id, activity_category, activity_subtype, activity_quantity, measurement_unit, reporting_start_date, reporting_end_date, additional_details)
               VALUES (?, 'electricity', 'grid_mix', ?, 'kWh', ?, ?, ?)`,
              [
                buildingId,
                Number(activity.electricity.consumption_kwh) || 0,
                startDate,
                endDate,
                JSON.stringify(activity.electricity),
              ]
            );
            lastInsertId = res.insertId;
          }

          if (activity.transportation?.distance_km !== undefined || activity.transportation?.fuel_liters !== undefined) {
            const useFuel = Number(activity.transportation.fuel_liters) > 0 && Number(activity.transportation.distance_km || 0) === 0;
            const qty = useFuel ? Number(activity.transportation.fuel_liters) : Number(activity.transportation.distance_km || 0);
            const unit = useFuel ? 'L' : 'km';
            const [res] = await conn.query(
              `INSERT INTO campus_activities 
               (building_id, activity_category, activity_subtype, activity_quantity, measurement_unit, reporting_start_date, reporting_end_date, additional_details)
               VALUES (NULL, 'transportation', ?, ?, ?, ?, ?, ?)`,
              [
                `${activity.transportation.vehicle_category || 'campus_shuttle'}_${activity.transportation.fuel_type || 'diesel'}`,
                qty,
                unit,
                startDate,
                endDate,
                JSON.stringify(activity.transportation),
              ]
            );
            if (!lastInsertId) lastInsertId = res.insertId;
          }

          if (activity.waste) {
            const totalWaste =
              (Number(activity.waste.food_waste_kg) || 0) +
              (Number(activity.waste.plastic_waste_kg) || 0) +
              (Number(activity.waste.paper_waste_kg) || 0) +
              (Number(activity.waste.general_waste_kg) || 0);

            const [res] = await conn.query(
              `INSERT INTO campus_activities 
               (building_id, activity_category, activity_subtype, activity_quantity, measurement_unit, reporting_start_date, reporting_end_date, additional_details)
               VALUES (NULL, 'waste', ?, ?, 'kg', ?, ?, ?)`,
              [
                activity.waste.disposal_method || 'landfill',
                totalWaste,
                startDate,
                endDate,
                JSON.stringify(activity.waste),
              ]
            );
            if (!lastInsertId) lastInsertId = res.insertId;
          }

          return { ...activity, id: lastInsertId || Date.now(), storage_mode: 'mysql_connected' };
        });
      } catch (err) {
        this._handleDbFailure(err, 'saveActivity');
      }
    }
    this._assertFallbackAllowed('saveActivity');
    return fallbackStore.saveActivity(activity);
  }

  async updateActivity(id, activity) {
    if (this.isMySQLActive) {
      try {
        const numQty =
          activity.electricity?.consumption_kwh ??
          activity.transportation?.distance_km ??
          activity.activity_quantity ??
          null;
        await query(
          `UPDATE campus_activities
           SET activity_quantity = COALESCE(?, activity_quantity),
               additional_details = COALESCE(?, additional_details)
           WHERE id = ?`,
          [numQty, JSON.stringify(activity), id]
        );
        return this.getActivity(id);
      } catch (err) {
        this._handleDbFailure(err, 'updateActivity');
      }
    }
    this._assertFallbackAllowed('updateActivity');
    return fallbackStore.saveActivity({ ...activity, id: Number(id) });
  }

  async deleteActivity(id) {
    if (this.isMySQLActive) {
      try {
        await query(`DELETE FROM campus_activities WHERE id = ?`, [id]);
        return true;
      } catch (err) {
        this._handleDbFailure(err, 'deleteActivity');
      }
    }
    this._assertFallbackAllowed('deleteActivity');
    return fallbackStore.deleteActivity(id);
  }

  // ── CARBON CALCULATIONS (Audited Calculation & Details) ─────────
  async saveCalculation(calc) {
    if (this.isMySQLActive) {
      try {
        return await withTransaction(async (conn) => {
          const title = calc.title || 'Campus Carbon Audit';
          const period = calc.reporting_period || new Date().toISOString().slice(0, 7);
          const regionCode = calc.region_code || 'US_EGRID';
          const totalKg = Number(calc.total_kg_co2e) || 0;
          const totalTonnes = Number(calc.total_tonnes_co2e) || totalKg / 1000;
          const grossKg = Number(calc.gross_emissions_kg ?? totalKg);
          const avoidedKg = Number(calc.avoided_emissions_kg ?? 0);
          const elecKg = Number(calc.breakdown?.electricity?.emissions_kg_co2e) || 0;
          const transKg = Number(calc.breakdown?.transportation?.emissions_kg_co2e) || 0;
          const wasteKg = Number(calc.breakdown?.waste?.emissions_kg_co2e) || 0;
          const highestCat = calc.highest_contributor?.category || 'Electricity';
          const highestPct = Number(calc.highest_contributor?.percentage) || 50;
          const uncertaintyStr = String(calc.uncertainty_rating || '').toLowerCase();
          const uncertaintyEnum = uncertaintyStr.includes('high')
            ? 'High'
            : uncertaintyStr.includes('moderate')
            ? 'Moderate'
            : 'Low';

          const [histRes] = await conn.query(
            `INSERT INTO calculation_history 
             (user_id, title, reporting_period, region_code, total_emissions_kg, total_emissions_tonnes,
              gross_emissions_kg, avoided_emissions_kg,
              electricity_emissions_kg, transportation_emissions_kg, waste_emissions_kg, 
              highest_contributor_category, highest_contributor_percentage, uncertainty_rating, activity_snapshot)
             VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              title,
              period,
              regionCode,
              totalKg,
              totalTonnes,
              grossKg,
              avoidedKg,
              elecKg,
              transKg,
              wasteKg,
              highestCat,
              highestPct,
              uncertaintyEnum,
              JSON.stringify(calc.activity_data || {}),
            ]
          );
          const calcId = histRes.insertId;

          if (calc.breakdown?.electricity) {
            const b = calc.breakdown.electricity;
            await conn.query(
              `INSERT INTO calculation_details 
               (calculation_id, emission_factor_id, activity_quantity, factor_value_used, factor_source_snapshot, calculation_formula, scope_category, result_kg_co2e)
               VALUES (?, NULL, ?, ?, ?, ?, 'Scope 2', ?)`,
              [
                calcId,
                b.consumption_kwh || 0,
                b.factor || 0.417,
                b.source_description || 'Regional Grid Mix',
                b.formula || '',
                b.emissions_kg_co2e || 0,
              ]
            );
          }

          if (calc.breakdown?.transportation) {
            const b = calc.breakdown.transportation;
            await conn.query(
              `INSERT INTO calculation_details 
               (calculation_id, emission_factor_id, activity_quantity, factor_value_used, factor_source_snapshot, calculation_formula, scope_category, result_kg_co2e)
               VALUES (?, NULL, ?, ?, ?, ?, 'Scope 1', ?)`,
              [
                calcId,
                b.calculation_method === 'fuel' ? b.fuel_liters || 0 : b.distance_km || 0,
                b.factor || 0.89,
                b.source_description || 'Fleet Transit Standard',
                b.formula || '',
                b.emissions_kg_co2e || 0,
              ]
            );
          }

          if (calc.breakdown?.waste) {
            const b = calc.breakdown.waste;
            await conn.query(
              `INSERT INTO calculation_details 
               (calculation_id, emission_factor_id, activity_quantity, factor_value_used, factor_source_snapshot, calculation_formula, scope_category, result_kg_co2e)
               VALUES (?, NULL, ?, ?, ?, ?, 'Scope 3', ?)`,
              [
                calcId,
                b.total_waste_kg || 0,
                b.factors?.general ?? 0.587,
                b.source_description || 'EPA WARM v15',
                b.formula || `${b.total_waste_kg || 0} kg (${b.disposal_method || 'landfill'})`,
                b.emissions_kg_co2e || 0,
              ]
            );
          }

          return {
            id: calcId,
            ...calc,
            calculated_at: new Date().toISOString(),
            storage_mode: 'mysql_connected',
          };
        });
      } catch (err) {
        this._handleDbFailure(err, 'saveCalculation');
      }
    }
    this._assertFallbackAllowed('saveCalculation');
    return fallbackStore.saveCalculation(calc);
  }

  async getCalculations() {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`
          SELECT id, title, reporting_period, region_code,
                 total_emissions_kg AS total_kg_co2e,
                 total_emissions_tonnes AS total_tonnes_co2e,
                 gross_emissions_kg, avoided_emissions_kg,
                 electricity_emissions_kg, transportation_emissions_kg, waste_emissions_kg,
                 highest_contributor_category, highest_contributor_percentage,
                 uncertainty_rating, activity_snapshot, calculated_at
          FROM calculation_history
          ORDER BY calculated_at DESC
        `);

        const detailRows = await query(`SELECT * FROM calculation_details ORDER BY id ASC`);
        const detailsByCalc = new Map();
        for (const d of detailRows) {
          if (!detailsByCalc.has(d.calculation_id)) detailsByCalc.set(d.calculation_id, []);
          detailsByCalc.get(d.calculation_id).push(d);
        }

        return rows.map((r) => {
          const snapshot =
            typeof r.activity_snapshot === 'string'
              ? (() => {
                  try {
                    return JSON.parse(r.activity_snapshot);
                  } catch {
                    return {};
                  }
                })()
              : r.activity_snapshot || {};

          const details = detailsByCalc.get(r.id) || [];
          const elecDetail = details.find((d) => d.scope_category === 'Scope 2');
          const transDetail = details.find((d) => d.scope_category === 'Scope 1');
          const wasteDetail = details.find((d) => d.scope_category === 'Scope 3');

          const totalKg = Number(r.total_kg_co2e);
          const grossKg = Number(r.gross_emissions_kg || totalKg);
          const elecKg = Number(r.electricity_emissions_kg);
          const transKg = Number(r.transportation_emissions_kg);
          const wasteKg = Number(r.waste_emissions_kg);
          const denom = grossKg > 0 ? grossKg : Math.max(1, elecKg + transKg + Math.max(0, wasteKg));

          const elecKwh = Number(
            snapshot?.electricity?.consumption_kwh ?? snapshot?.electricity_kwh ?? elecDetail?.activity_quantity ?? 0
          );
          const transDist = Number(
            snapshot?.transportation?.distance_km ?? snapshot?.shuttle_km ?? transDetail?.activity_quantity ?? 0
          );
          const wasteKgTotal = Number(
            snapshot?.waste_kg ??
              ((Number(snapshot?.waste?.food_waste_kg) || 0) +
                (Number(snapshot?.waste?.plastic_waste_kg) || 0) +
                (Number(snapshot?.waste?.paper_waste_kg) || 0) +
                (Number(snapshot?.waste?.general_waste_kg) || 0) ||
                wasteDetail?.activity_quantity ||
                0)
          );

          return {
            ...r,
            total_kg_co2e: totalKg,
            total_tonnes_co2e: Number(r.total_tonnes_co2e),
            gross_emissions_kg: grossKg,
            avoided_emissions_kg: Number(r.avoided_emissions_kg || 0),
            activity_data: snapshot,
            details,
            breakdown: {
              electricity: {
                consumption_kwh: elecKwh,
                emissions_kg_co2e: elecKg,
                percentage: Math.round((elecKg / denom) * 1000) / 10,
                formula: elecDetail?.calculation_formula || `${elecKwh} kWh × regional grid factor`,
                source_description: elecDetail?.factor_source_snapshot || r.region_code || 'EPA eGRID',
              },
              transportation: {
                distance_km: transDist,
                emissions_kg_co2e: transKg,
                percentage: Math.round((transKg / denom) * 1000) / 10,
                formula: transDetail?.calculation_formula || `${transDist} km × fleet factor`,
                source_description: transDetail?.factor_source_snapshot || 'EPA GHG / FTA',
              },
              waste: {
                total_waste_kg: wasteKgTotal,
                emissions_kg_co2e: wasteKg,
                percentage: Math.round((Math.max(0, wasteKg) / denom) * 1000) / 10,
                formula: wasteDetail?.calculation_formula || `${wasteKgTotal} kg waste stream`,
                source_description: wasteDetail?.factor_source_snapshot || 'EPA WARM v15',
              },
            },
            highest_contributor: {
              category: r.highest_contributor_category,
              percentage: Number(r.highest_contributor_percentage),
              emissions_kg_co2e: Math.max(elecKg, transKg, wasteKg),
            },
          };
        });
      } catch (err) {
        this._handleDbFailure(err, 'getCalculations');
      }
    }
    this._assertFallbackAllowed('getCalculations');
    return fallbackStore.getCalculations();
  }

  async getCalculation(id) {
    if (this.isMySQLActive) {
      try {
        const all = await this.getCalculations();
        return all.find((c) => Number(c.id) === Number(id)) || null;
      } catch (err) {
        this._handleDbFailure(err, 'getCalculation');
      }
    }
    this._assertFallbackAllowed('getCalculation');
    return fallbackStore.getCalculation(id);
  }

  // ── AI RECOMMENDATIONS & SOURCES ────────────────────────────────
  async saveRecommendations(recs, calculationId = null) {
    if (this.isMySQLActive) {
      try {
        return await withTransaction(async (conn) => {
          const saved = [];
          for (const r of recs) {
            const [res] = await conn.query(
              `INSERT INTO ai_recommendations 
               (calculation_id, title, description, category, reason, expected_benefit, implementation_difficulty, priority, status, responsible_department)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                calculationId || r.calculation_id || null,
                r.title,
                r.description,
                r.category || 'Efficiency',
                r.reason || '',
                r.expected_benefit || '',
                r.difficulty || 'Medium',
                r.priority || 'High',
                r.status || 'Planned',
                r.responsible_department || 'Facilities & Energy Management',
              ]
            );
            const recId = res.insertId;

            if (Array.isArray(r.references)) {
              for (const ref of r.references) {
                const isVerified =
                  typeof ref === 'string' &&
                  (ref.includes('ASHRAE') ||
                    ref.includes('EPA') ||
                    ref.includes('ISO') ||
                    ref.includes('FTA') ||
                    ref.includes('DOE') ||
                    ref.includes('Labs21') ||
                    ref.includes('DEFRA') ||
                    ref.includes('CEA'));
                await conn.query(
                  `INSERT INTO recommendation_sources (recommendation_id, source_title, verification_status)
                   VALUES (?, ?, ?)`,
                  [recId, String(ref), isVerified ? 'verified' : 'standard']
                );
              }
            }

            saved.push({ id: recId, ...r });
          }
          return saved;
        });
      } catch (err) {
        this._handleDbFailure(err, 'saveRecommendations');
      }
    }
    this._assertFallbackAllowed('saveRecommendations');
    return fallbackStore.saveRecommendations(recs);
  }

  async getRecommendations(calculationId = null) {
    if (this.isMySQLActive) {
      try {
        let sql = `
          SELECT r.*, GROUP_CONCAT(s.source_title SEPARATOR '||') AS sources_concat
          FROM ai_recommendations r
          LEFT JOIN recommendation_sources s ON r.id = s.recommendation_id
        `;
        const params = [];
        if (calculationId) {
          sql += ` WHERE r.calculation_id = ? `;
          params.push(calculationId);
        }
        sql += ` GROUP BY r.id ORDER BY r.generated_date DESC `;
        const rows = await query(sql, params);

        return rows.map((r) => ({
          id: r.id,
          calculation_id: r.calculation_id,
          title: r.title,
          description: r.description,
          category: r.category,
          reason: r.reason,
          expected_benefit: r.expected_benefit,
          difficulty: r.implementation_difficulty,
          priority: r.priority,
          status: r.status,
          responsible_department: r.responsible_department,
          target_completion_date: r.target_completion_date,
          estimated_reduction_kg: r.estimated_reduction_kg ? Number(r.estimated_reduction_kg) : undefined,
          actual_measured_reduction_kg: r.actual_measured_reduction_kg
            ? Number(r.actual_measured_reduction_kg)
            : undefined,
          references: r.sources_concat ? r.sources_concat.split('||') : [],
          created_at: r.generated_date,
        }));
      } catch (err) {
        this._handleDbFailure(err, 'getRecommendations');
      }
    }
    this._assertFallbackAllowed('getRecommendations');
    return fallbackStore.getRecommendations(calculationId);
  }

  async updateRecommendationStatus(id, status) {
    if (this.isMySQLActive) {
      try {
        await query(`UPDATE ai_recommendations SET status = ? WHERE id = ?`, [status, id]);
        const rows = await query(`SELECT * FROM ai_recommendations WHERE id = ?`, [id]);
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'updateRecommendationStatus');
      }
    }
    this._assertFallbackAllowed('updateRecommendationStatus');
    return fallbackStore.updateRecommendationStatus(id, status);
  }

  async updateActionDetails(id, details) {
    if (this.isMySQLActive) {
      try {
        await query(
          `UPDATE ai_recommendations SET 
           responsible_department = COALESCE(?, responsible_department),
           target_completion_date = COALESCE(?, target_completion_date),
           status = COALESCE(?, status),
           actual_measured_reduction_kg = COALESCE(?, actual_measured_reduction_kg)
           WHERE id = ?`,
          [
            details.responsible_department ?? null,
            details.target_completion_date ?? null,
            details.status ?? null,
            details.actual_measured_reduction_kg ?? null,
            id,
          ]
        );
        const rows = await query(`SELECT * FROM ai_recommendations WHERE id = ?`, [id]);
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'updateActionDetails');
      }
    }
    this._assertFallbackAllowed('updateActionDetails');
    return fallbackStore.updateActionDetails(id, details);
  }

  // ── SCENARIOS & SCENARIO RESULTS ────────────────────────────────
  async getScenarios() {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`
          SELECT s.*, 
            r.simulated_electricity_kwh, r.simulated_transport_km, r.simulated_waste_kg,
            r.baseline_emissions_kg, r.simulated_emissions_kg, r.estimated_carbon_savings_kg,
            r.percentage_reduction, r.breakdown_json
          FROM scenarios s
          LEFT JOIN scenario_results r ON s.id = r.scenario_id
          ORDER BY s.created_date ASC
        `);
        return rows.map((s) => ({
          id: s.id,
          name: s.scenario_name,
          description: s.description,
          adjustments: typeof s.adjustments === 'string' ? JSON.parse(s.adjustments) : s.adjustments,
          estimated_cost_usd: Number(s.estimated_cost_usd) || undefined,
          payback_years: Number(s.payback_years) || undefined,
          calculated: {
            baseline_emissions_kg: Number(s.baseline_emissions_kg) || 0,
            simulated_emissions_kg: Number(s.simulated_emissions_kg) || 0,
            carbon_saved_kg: Number(s.estimated_carbon_savings_kg) || 0,
            reduction_percentage: Number(s.percentage_reduction) || 0,
            breakdown: typeof s.breakdown_json === 'string' ? JSON.parse(s.breakdown_json) : s.breakdown_json || {},
          },
        }));
      } catch (err) {
        this._handleDbFailure(err, 'getScenarios');
      }
    }
    this._assertFallbackAllowed('getScenarios');
    return fallbackStore.getScenarios();
  }

  async getScenario(id) {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`SELECT * FROM scenarios WHERE id = ?`, [id]);
        return rows[0] || null;
      } catch (err) {
        this._handleDbFailure(err, 'getScenario');
      }
    }
    this._assertFallbackAllowed('getScenario');
    return fallbackStore.getScenario(id);
  }

  async saveScenario(scenario) {
    if (this.isMySQLActive) {
      try {
        return await withTransaction(async (conn) => {
          const id = scenario.id || `scen-${Date.now()}`;
          const name = scenario.name || scenario.scenario_name || 'Custom Scenario';
          const desc = scenario.description || '';
          const adjJson = JSON.stringify(scenario.adjustments || {});
          const cost = Number(scenario.estimated_cost_usd) || 0;
          const payback = Number(scenario.payback_years) || 0;

          await conn.query(
            `INSERT INTO scenarios (id, scenario_name, description, adjustments, estimated_cost_usd, payback_years)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE 
               scenario_name = VALUES(scenario_name), description = VALUES(description),
               adjustments = VALUES(adjustments), estimated_cost_usd = VALUES(estimated_cost_usd),
               payback_years = VALUES(payback_years)`,
            [id, name, desc, adjJson, cost, payback]
          );

          if (scenario.calculated) {
            const c = scenario.calculated;
            await conn.query(`DELETE FROM scenario_results WHERE scenario_id = ?`, [id]);
            await conn.query(
              `INSERT INTO scenario_results 
               (scenario_id, simulated_electricity_kwh, simulated_transport_km, simulated_waste_kg, 
                baseline_emissions_kg, simulated_emissions_kg, estimated_carbon_savings_kg, percentage_reduction, breakdown_json)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                id,
                c.simulated_electricity_kwh || 0,
                c.simulated_transport_km || 0,
                c.simulated_waste_kg || 0,
                c.baseline_emissions_kg || 0,
                c.simulated_emissions_kg || 0,
                c.carbon_saved_kg || 0,
                c.reduction_percentage || 0,
                JSON.stringify(c.breakdown || {}),
              ]
            );
          }

          return { id, ...scenario };
        });
      } catch (err) {
        this._handleDbFailure(err, 'saveScenario');
      }
    }
    this._assertFallbackAllowed('saveScenario');
    return fallbackStore.saveScenario(scenario);
  }

  async deleteScenario(id) {
    if (this.isMySQLActive) {
      try {
        await query(`DELETE FROM scenarios WHERE id = ?`, [id]);
        return true;
      } catch (err) {
        this._handleDbFailure(err, 'deleteScenario');
      }
    }
    this._assertFallbackAllowed('deleteScenario');
    return fallbackStore.deleteScenario(id);
  }

  // ── SUSTAINABILITY TARGETS ──────────────────────────────────────
  async getTargets() {
    if (this.isMySQLActive) {
      try {
        const rows = await query(`SELECT * FROM sustainability_targets ORDER BY deadline ASC`);
        return rows;
      } catch (err) {
        this._handleDbFailure(err, 'getTargets');
      }
    }
    this._assertFallbackAllowed('getTargets');
    return fallbackStore.getTargets();
  }

  async createTarget(data) {
    if (this.isMySQLActive) {
      try {
        const baseKg = Number(data.baseline_emissions_kg) || 10000;
        const redPct = Number(data.target_reduction_percentage) || 30;
        const targetKg = Number(data.target_emissions_kg) || Math.round(baseKg * (1 - redPct / 100) * 10) / 10;
        const res = await query(
          `INSERT INTO sustainability_targets 
           (target_description, baseline_emissions_kg, target_reduction_percentage, target_emissions_kg, start_date, deadline, current_progress_percentage, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.target_description,
            baseKg,
            redPct,
            targetKg,
            data.start_date || new Date().toISOString().slice(0, 10),
            data.deadline || '2030-12-31',
            Number(data.current_progress_percentage) || 0,
            data.status || 'on_track',
          ]
        );
        return { id: res.insertId, ...data, target_emissions_kg: targetKg };
      } catch (err) {
        this._handleDbFailure(err, 'createTarget');
      }
    }
    this._assertFallbackAllowed('createTarget');
    return fallbackStore.createTarget(data);
  }

  async updateTargetProgress(id, progress, status = 'on_track') {
    if (this.isMySQLActive) {
      try {
        await query(
          `UPDATE sustainability_targets SET current_progress_percentage = ?, status = ? WHERE id = ?`,
          [progress, status, id]
        );
        const rows = await query(`SELECT * FROM sustainability_targets WHERE id = ?`, [id]);
        return rows[0] || { id, current_progress_percentage: progress, status };
      } catch (err) {
        this._handleDbFailure(err, 'updateTargetProgress');
      }
    }
    this._assertFallbackAllowed('updateTargetProgress');
    return fallbackStore.updateTargetProgress(id, progress, status);
  }

  // ── ANOMALY ALERTS & SCORES ─────────────────────────────────────
  async getAlerts() {
    if (this.isMySQLActive) {
      try {
        const storedAlerts = await query(`
          SELECT a.*, b.name AS building_name
          FROM anomaly_alerts a
          LEFT JOIN campus_buildings b ON a.building_id = b.id
          ORDER BY a.created_date DESC
        `);
        if (storedAlerts.length > 0) return storedAlerts;

        // Dynamically inspect historical building electricity logs (>= 4 months needed)
        const acts = await query(`
          SELECT a.building_id, b.name AS building_name, a.activity_quantity, a.reporting_end_date
          FROM campus_activities a
          JOIN campus_buildings b ON a.building_id = b.id
          WHERE a.activity_category = 'electricity'
          ORDER BY a.reporting_end_date ASC
        `);

        const byBuilding = new Map();
        for (const row of acts) {
          if (!byBuilding.has(row.building_id)) byBuilding.set(row.building_id, []);
          byBuilding.get(row.building_id).push(row);
        }

        const detected = [];
        for (const [bId, list] of byBuilding.entries()) {
          if (list.length < 4) continue;
          const prior = list.slice(0, -1);
          const latest = list[list.length - 1];
          const avg = prior.reduce((s, r) => s + Number(r.activity_quantity || 0), 0) / prior.length;
          if (avg <= 0) continue;
          const pct = Math.round(((Number(latest.activity_quantity) - avg) / avg) * 1000) / 10;
          if (Math.abs(pct) >= 20) {
            detected.push({
              id: detected.length + 1,
              building_id: bId,
              building_name: latest.building_name,
              activity_category: 'electricity',
              previous_consumption: Math.round(avg),
              current_consumption: Number(latest.activity_quantity),
              percentage_change: pct,
              percentage_deviation: pct,
              severity: Math.abs(pct) >= 35 ? 'high' : 'medium',
              alert_description: `${latest.building_name} deviated ${pct > 0 ? '+' : ''}${pct}% vs prior ${prior.length}-month average.`,
              ai_hypothesis: 'Hypothesis (unverified): Requires submeter HVAC/occupancy verification.',
              status: 'active',
              created_date: new Date().toISOString(),
            });
          }
        }
        return detected;
      } catch (err) {
        this._handleDbFailure(err, 'getAlerts');
      }
    }
    this._assertFallbackAllowed('getAlerts');
    return fallbackStore.detectStatisticalAnomalies(20);
  }

  async getScores() {
    if (this.isMySQLActive) {
      try {
        return await query(`
          SELECT s.*, b.name AS building_name
          FROM sustainability_scores s
          JOIN campus_buildings b ON s.building_id = b.id
          ORDER BY s.green_score DESC
        `);
      } catch (err) {
        this._handleDbFailure(err, 'getScores');
      }
    }
    this._assertFallbackAllowed('getScores');
    return this.getBuildings().then((blds) =>
      blds.map((b) => ({
        id: b.id,
        building_id: b.id,
        building_name: b.name,
        green_score: Number(b.sustainability_score || 70),
        scoring_period: b.latest_month || '2024-12',
      }))
    );
  }

  // ── CAMPUS SUMMARY & EMISSION FACTORS ───────────────────────────
  async getCampusSummary() {
    if (this.isMySQLActive) {
      try {
        const buildings = await this.getBuildings();
        const calcs = await this.getCalculations();
        const totalElec = buildings.reduce((s, b) => s + Number(b.latest_electricity || 0), 0);
        const avgScore =
          buildings.length > 0
            ? Math.round(
                (buildings.reduce((s, b) => s + Number(b.sustainability_score || 75), 0) / buildings.length) * 10
              ) / 10
            : 75;
        const latestCalc = calcs[0];
        const latest = {
          month: latestCalc?.reporting_period || new Date().toISOString().slice(0, 7),
          total_electricity_kwh: totalElec,
          total_emissions_kg_co2: latestCalc ? Number(latestCalc.total_kg_co2e) : Math.round(totalElec * 0.417 * 10) / 10,
          total_water_gallons: 0,
          total_waste_tons: 0,
          total_recycled_tons: 0,
          renewable_percentage: Math.min(
            100,
            Math.round(
              (buildings.reduce((s, b) => s + Number(b.solar_panels || 0) * 60, 0) / Math.max(1, totalElec)) * 1000
            ) / 10
          ),
          campus_sustainability_score: avgScore,
        };
        const history = calcs
          .slice(0, 12)
          .reverse()
          .map((c) => ({
            month: c.reporting_period || String(c.calculated_at || '').slice(0, 7),
            total_electricity_kwh: c.activity_data?.electricity?.consumption_kwh || 0,
            total_emissions_kg_co2: Number(c.total_kg_co2e || 0),
          }));
        return { latest, history, buildings, trend: null };
      } catch (err) {
        this._handleDbFailure(err, 'getCampusSummary');
      }
    }

    this._assertFallbackAllowed('getCampusSummary');
    const summaries = fallbackStore.prepare('SELECT * FROM campus_summary ORDER BY month').all();
    const latest = summaries[summaries.length - 1];
    const buildings = await this.getBuildings();
    let trend = null;
    if (summaries.length >= 2 && latest) {
      const prev = summaries[summaries.length - 2];
      trend = {
        emissions_change:
          Math.round(((latest.total_emissions_kg_co2 - prev.total_emissions_kg_co2) / prev.total_emissions_kg_co2) * 1000) /
          10,
        electricity_change:
          Math.round(((latest.total_electricity_kwh - prev.total_electricity_kwh) / prev.total_electricity_kwh) * 1000) / 10,
      };
    }
    return { latest, history: summaries, buildings, trend };
  }

  async getEmissionFactors() {
    if (this.isMySQLActive) {
      try {
        return await query(`SELECT * FROM emission_factors ORDER BY region_code, activity_category`);
      } catch (err) {
        this._handleDbFailure(err, 'getEmissionFactors');
      }
    }
    this._assertFallbackAllowed('getEmissionFactors');
    return fallbackStore.prepare('SELECT * FROM emission_factors').all();
  }

  // ── DASHBOARD AGGREGATED ANALYTICS ──────────────────────────────
  async getDashboardAnalytics() {
    const buildings = await this.getBuildings();
    const calculations = await this.getCalculations();
    const targets = await this.getTargets();
    const latestCalc = calculations[0] || null;

    const totalArea = buildings.reduce((acc, b) => acc + Number(b.area_sqft || 0), 0);
    const avgScore =
      buildings.length > 0
        ? Math.round((buildings.reduce((acc, b) => acc + Number(b.sustainability_score || 0), 0) / buildings.length) * 10) /
          10
        : 0;

    return {
      storage_mode: this.getStorageMode(),
      summary: {
        total_emissions_kg_co2: latestCalc ? latestCalc.total_kg_co2e : 0,
        total_tonnes: latestCalc ? latestCalc.total_tonnes_co2e : 0,
        total_buildings: buildings.length,
        total_area_sqft: totalArea,
        average_sustainability_score: avgScore,
        latest_audit_period: latestCalc?.reporting_period || null,
      },
      breakdown: latestCalc?.breakdown || {
        electricity: { emissions_kg_co2e: 0, percentage: 0 },
        transportation: { emissions_kg_co2e: 0, percentage: 0 },
        waste: { emissions_kg_co2e: 0, percentage: 0 },
      },
      buildings,
      targets,
    };
  }
}

export const mySQLService = new MySQLDataService();
