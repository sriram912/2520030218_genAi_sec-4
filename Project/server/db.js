import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, 'greencampus-store.json');

// In-memory data store with file persistence
class PureDataStore {
  constructor() {
    this.data = {
      users: [],
      buildings: [],
      energy_readings: [],
      emission_factors: [],
      campus_summary: [],
      ai_chat_history: [],
      campus_activities: [],
      carbon_calculations: [],
      scenarios: [],
      ai_recommendations: [],
      scenario_analyses: [],
      sustainability_targets: [],
      anomaly_alerts: [],
      sustainability_scores: [],
    };
    this.load();
    if (this.data.buildings.length === 0 || !this.data.campus_activities || this.data.campus_activities.length === 0) {
      this.seedInitialData();
    }
    if (!this.data.sustainability_targets || this.data.sustainability_targets.length === 0) {
      this.data.sustainability_targets = [
        {
          id: 1,
          target_description: '2030 Campus Climate Commitment: 30% Net GHG Reduction',
          baseline_emissions_kg: 10459.1,
          target_reduction_percentage: 30.0,
          target_emissions_kg: 7321.4,
          start_date: '2024-01-01',
          deadline: '2030-12-31',
          current_progress_percentage: 42.5,
          status: 'on_track',
          created_at: '2024-01-15T08:00:00.000Z',
        },
      ];
      this.save();
    }
  }

  load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        this.data = {
          ...this.data,
          ...parsed,
          users: parsed.users || [],
          campus_activities: parsed.campus_activities || [],
          carbon_calculations: parsed.carbon_calculations || [],
          scenarios: parsed.scenarios || [],
          ai_recommendations: parsed.ai_recommendations || [],
          scenario_analyses: parsed.scenario_analyses || [],
          sustainability_targets: parsed.sustainability_targets || [],
          anomaly_alerts: parsed.anomaly_alerts || [],
          sustainability_scores: parsed.sustainability_scores || [],
        };
      }
    } catch (e) {
      console.warn('Initializing fresh store:', e.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Save error:', e.message);
    }
  }

  seedInitialData() {
    console.log('Seeding GreenCampus database with calibrated institutional data and impact scenarios...');

    this.data.buildings = [
      { id: 1, name: 'Science Building', type: 'laboratory', floors: 4, area_sqft: 25000, solar_panels: 48, sustainability_score: 72 },
      { id: 2, name: 'Engineering Block', type: 'academic', floors: 5, area_sqft: 30000, solar_panels: 64, sustainability_score: 68 },
      { id: 3, name: 'Library', type: 'academic', floors: 3, area_sqft: 20000, solar_panels: 32, sustainability_score: 81 },
      { id: 4, name: 'Student Center', type: 'recreational', floors: 2, area_sqft: 15000, solar_panels: 24, sustainability_score: 75 },
      { id: 5, name: 'Administration', type: 'administrative', floors: 3, area_sqft: 12000, solar_panels: 16, sustainability_score: 70 },
      { id: 6, name: 'Sports Complex', type: 'recreational', floors: 2, area_sqft: 35000, solar_panels: 40, sustainability_score: 62 },
      { id: 7, name: 'Dormitory A', type: 'residential', floors: 6, area_sqft: 40000, solar_panels: 56, sustainability_score: 65 },
      { id: 8, name: 'Cafeteria', type: 'dining', floors: 1, area_sqft: 8000, solar_panels: 12, sustainability_score: 73 },
      { id: 9, name: 'Research Lab', type: 'laboratory', floors: 4, area_sqft: 22000, solar_panels: 52, sustainability_score: 69 },
      { id: 10, name: 'Auditorium', type: 'academic', floors: 2, area_sqft: 18000, solar_panels: 20, sustainability_score: 71 },
    ];

    this.data.emission_factors = [
      // Electricity
      { id: 1, category: 'electricity', source: 'grid_electricity', factor_kg_co2: 0.417, unit: 'kg CO2e/kWh', description: 'EPA eGRID 2023 US National Average' },
      // Transportation
      { id: 2, category: 'transportation', source: 'passenger_car_petrol', factor_kg_co2: 0.170, unit: 'kg CO2e/km', description: 'EPA GHG Hub Passenger Vehicle (Gasoline)' },
      { id: 3, category: 'transportation', source: 'passenger_car_diesel', factor_kg_co2: 0.171, unit: 'kg CO2e/km', description: 'EPA GHG Hub Passenger Vehicle (Diesel)' },
      { id: 4, category: 'transportation', source: 'passenger_car_electric', factor_kg_co2: 0.053, unit: 'kg CO2e/km', description: 'EPA Average EV Fleet (Grid Indirect)' },
      { id: 5, category: 'transportation', source: 'passenger_car_cng', factor_kg_co2: 0.145, unit: 'kg CO2e/km', description: 'Compressed Natural Gas Light Fleet' },
      { id: 6, category: 'transportation', source: 'campus_shuttle_diesel', factor_kg_co2: 0.890, unit: 'kg CO2e/vehicle-km', description: 'Campus Transit Bus (Diesel)' },
      { id: 7, category: 'transportation', source: 'campus_shuttle_electric', factor_kg_co2: 0.280, unit: 'kg CO2e/vehicle-km', description: 'Electric Campus Transit Shuttle' },
      { id: 8, category: 'transportation', source: 'motorcycle_twowheeler', factor_kg_co2: 0.082, unit: 'kg CO2e/km', description: 'Campus Two-Wheeler / Scooter' },
      { id: 9, category: 'transportation', source: 'utility_van_delivery', factor_kg_co2: 0.245, unit: 'kg CO2e/km', description: 'Facilities Light Delivery Van' },
      // Waste
      { id: 10, category: 'waste', source: 'food_waste_landfill', factor_kg_co2: 1.15, unit: 'kg CO2e/kg', description: 'EPA WARM Organic Food Waste in Landfill' },
      { id: 11, category: 'waste', source: 'food_waste_compost', factor_kg_co2: 0.08, unit: 'kg CO2e/kg', description: 'Managed Aerobic Composting' },
      { id: 12, category: 'waste', source: 'food_waste_digestion', factor_kg_co2: -0.12, unit: 'kg CO2e/kg', description: 'Anaerobic Digestion with Methane Capture' },
      { id: 13, category: 'waste', source: 'plastic_waste_landfill', factor_kg_co2: 0.04, unit: 'kg CO2e/kg', description: 'Landfilled Mixed Polymers' },
      { id: 14, category: 'waste', source: 'plastic_waste_incineration', factor_kg_co2: 1.85, unit: 'kg CO2e/kg', description: 'Waste-to-Energy Combustion of Plastics' },
      { id: 15, category: 'waste', source: 'plastic_waste_recycled', factor_kg_co2: -1.20, unit: 'kg CO2e/kg', description: 'Avoided Virgin Polymer Production' },
      { id: 16, category: 'waste', source: 'paper_waste_landfill', factor_kg_co2: 1.28, unit: 'kg CO2e/kg', description: 'Decomposed Cellulose Methane' },
      { id: 17, category: 'waste', source: 'paper_waste_recycled', factor_kg_co2: -0.85, unit: 'kg CO2e/kg', description: 'Recycled Paper Products Offset' },
      { id: 18, category: 'waste', source: 'general_waste_landfill', factor_kg_co2: 0.587, unit: 'kg CO2e/kg', description: 'Municipal Solid Waste (Mixed Landfill)' },
      { id: 19, category: 'waste', source: 'general_waste_wte', factor_kg_co2: 0.420, unit: 'kg CO2e/kg', description: 'Mixed Waste-to-Energy Incineration' },
      { id: 20, category: 'waste', source: 'general_waste_recycled', factor_kg_co2: -0.183, unit: 'kg CO2e/kg', description: 'EPA WARM Municipal Materials Diverted' },
    ];

    const months = [
      '2024-01','2024-02','2024-03','2024-04','2024-05','2024-06',
      '2024-07','2024-08','2024-09','2024-10','2024-11','2024-12'
    ];

    const baseConsumption = {
      laboratory: { elec: 8500, gas: 120, water: 15000, waste: 2.5, recycled: 1.2 },
      academic: { elec: 6000, gas: 90, water: 10000, waste: 1.8, recycled: 0.9 },
      recreational: { elec: 7500, gas: 80, water: 20000, waste: 2.0, recycled: 0.8 },
      administrative: { elec: 4000, gas: 60, water: 5000, waste: 1.0, recycled: 0.6 },
      residential: { elec: 9000, gas: 150, water: 25000, waste: 3.0, recycled: 1.0 },
      dining: { elec: 5500, gas: 200, water: 12000, waste: 3.5, recycled: 1.5 },
    };

    const seasonalMult = [1.15, 1.10, 1.0, 0.90, 0.85, 0.95, 1.05, 1.0, 0.90, 0.95, 1.05, 1.15];

    let readingId = 1;
    for (const b of this.data.buildings) {
      const base = baseConsumption[b.type] || baseConsumption.academic;
      for (let mi = 0; mi < months.length; mi++) {
        const mult = seasonalMult[mi];
        const bvar = 1 + (b.id * 0.03 - 0.15);
        this.data.energy_readings.push({
          id: readingId++,
          building_id: b.id,
          month: months[mi],
          electricity_kwh: Math.round(base.elec * mult * bvar),
          natural_gas_therms: Math.round(base.gas * mult * bvar * 10) / 10,
          water_gallons: Math.round(base.water * mult * bvar),
          waste_tons: Math.round(base.waste * mult * bvar * 100) / 100,
          recycled_tons: Math.round(base.recycled * mult * bvar * 100) / 100,
          recorded_at: new Date().toISOString(),
        });
      }
    }

    // Compute campus summary per month
    let summaryId = 1;
    for (const m of months) {
      const mReadings = this.data.energy_readings.filter((r) => r.month === m);
      const totalElec = mReadings.reduce((s, r) => s + r.electricity_kwh, 0);
      const totalGas = mReadings.reduce((s, r) => s + r.natural_gas_therms, 0);
      const totalWater = mReadings.reduce((s, r) => s + r.water_gallons, 0);
      const totalWaste = mReadings.reduce((s, r) => s + r.waste_tons, 0);
      const totalRecycled = mReadings.reduce((s, r) => s + r.recycled_tons, 0);

      const totalEmissions =
        totalElec * 0.417 +
        totalGas * 5.3 +
        totalWater * 0.0036 +
        totalWaste * 587 +
        totalRecycled * -183;

      const totalSolarGen = this.data.buildings.reduce((s, b) => s + b.solar_panels * 0.4 * 150, 0);
      const renewablePct = Math.round((totalSolarGen / totalElec) * 100 * 10) / 10;
      const avgScore =
        Math.round(
          (this.data.buildings.reduce((s, b) => s + b.sustainability_score, 0) /
            this.data.buildings.length) *
            10
        ) / 10;

      this.data.campus_summary.push({
        id: summaryId++,
        month: m,
        total_electricity_kwh: totalElec,
        total_emissions_kg_co2: Math.round(totalEmissions * 100) / 100,
        total_water_gallons: totalWater,
        total_waste_tons: Math.round(totalWaste * 100) / 100,
        total_recycled_tons: Math.round(totalRecycled * 100) / 100,
        renewable_percentage: renewablePct,
        campus_sustainability_score: avgScore,
      });
    }

    // ── Seed Campus Activity Records ────────────────────────────
    this.data.campus_activities = [
      {
        id: 1,
        title: 'Fall Term Campus Operations Audit',
        reporting_period: '2024-11',
        created_at: '2024-11-20T10:00:00.000Z',
        electricity: {
          building_id: 1,
          building_name: 'Science Building',
          reporting_month: '2024-11',
          consumption_kwh: 12500,
          notes: 'High lab autoclave & HVAC baseload during midterm research phase',
        },
        transportation: {
          vehicle_category: 'campus_shuttle',
          fuel_type: 'diesel',
          distance_km: 4200,
          vehicle_count: 4,
          fuel_liters: 850,
          reporting_period: 'Monthly',
        },
        waste: {
          food_waste_kg: 450,
          plastic_waste_kg: 280,
          paper_waste_kg: 320,
          general_waste_kg: 1100,
          disposal_method: 'landfill',
        },
      },
      {
        id: 2,
        title: 'Winter Session Baseline Profile',
        reporting_period: '2024-12',
        created_at: '2024-12-18T14:30:00.000Z',
        electricity: {
          building_id: 2,
          building_name: 'Engineering Block',
          reporting_month: '2024-12',
          consumption_kwh: 14200,
          notes: 'Computer science cluster servers and heating load active',
        },
        transportation: {
          vehicle_category: 'fleet_car',
          fuel_type: 'petrol',
          distance_km: 5600,
          vehicle_count: 8,
          fuel_liters: 520,
          reporting_period: 'Monthly',
        },
        waste: {
          food_waste_kg: 380,
          plastic_waste_kg: 240,
          paper_waste_kg: 410,
          general_waste_kg: 950,
          disposal_method: 'recycled',
        },
      },
    ];

    // ── Seed Carbon Calculations ───────────────────────────────
    this.data.carbon_calculations = [
      {
        id: 1,
        activity_id: 1,
        title: 'Fall Term Campus Operations Audit',
        calculated_at: '2024-11-20T10:05:00.000Z',
        reporting_period: '2024-11',
        total_kg_co2e: 10459.1,
        total_tonnes_co2e: 10.46,
        breakdown: {
          electricity: {
            consumption_kwh: 12500,
            emissions_kg_co2e: 5212.5,
            factor: 0.417,
            factor_unit: 'kg CO2e/kWh',
            percentage: 49.8,
            source_description: 'Science Building Meter (EPA eGRID)',
          },
          transportation: {
            distance_km: 4200,
            vehicle_category: 'campus_shuttle',
            fuel_type: 'diesel',
            emissions_kg_co2e: 3738.0,
            factor: 0.890,
            factor_unit: 'kg CO2e/km',
            percentage: 35.7,
            source_description: '4 Diesel Transit Shuttles',
          },
          waste: {
            total_waste_kg: 2150,
            disposal_method: 'landfill',
            emissions_kg_co2e: 1508.6,
            food_emissions_kg: 517.5,
            plastic_emissions_kg: 11.2,
            paper_emissions_kg: 409.6,
            general_emissions_kg: 570.3,
            percentage: 14.4,
            source_description: 'Landfill Disposal via Municipal Carrier',
          },
        },
        highest_contributor: {
          category: 'Electricity',
          percentage: 49.8,
          emissions_kg_co2e: 5212.5,
          facility: 'Science Building',
        },
        comparison_with_previous: {
          previous_total_kg: 11200.0,
          delta_kg: -740.9,
          delta_percentage: -6.6,
        },
      },
      {
        id: 2,
        activity_id: 2,
        title: 'Winter Session Baseline Profile',
        calculated_at: '2024-12-18T14:35:00.000Z',
        reporting_period: '2024-12',
        total_kg_co2e: 7041.4,
        total_tonnes_co2e: 7.04,
        breakdown: {
          electricity: {
            consumption_kwh: 14200,
            emissions_kg_co2e: 5921.4,
            factor: 0.417,
            factor_unit: 'kg CO2e/kWh',
            percentage: 84.1,
            source_description: 'Engineering Block Grid Load',
          },
          transportation: {
            distance_km: 5600,
            vehicle_category: 'fleet_car',
            fuel_type: 'petrol',
            emissions_kg_co2e: 952.0,
            factor: 0.170,
            factor_unit: 'kg CO2e/km',
            percentage: 13.5,
            source_description: '8 Patrol & Admin Cars',
          },
          waste: {
            total_waste_kg: 1980,
            disposal_method: 'recycled',
            emissions_kg_co2e: 168.0,
            food_emissions_kg: 30.4,
            plastic_emissions_kg: -288.0,
            paper_emissions_kg: -348.5,
            general_emissions_kg: 774.1,
            percentage: 2.4,
            source_description: 'Material Recovery & Diversion',
          },
        },
        highest_contributor: {
          category: 'Electricity',
          percentage: 84.1,
          emissions_kg_co2e: 5921.4,
          facility: 'Engineering Block',
        },
        comparison_with_previous: {
          previous_total_kg: 10459.1,
          delta_kg: -3417.7,
          delta_percentage: -32.7,
        },
      },
    ];

    // ── Seed AI Recommendations ────────────────────────────────
    this.data.ai_recommendations = [
      {
        id: 1,
        calculation_id: 1,
        title: 'Smart VAV Demand-Controlled Ventilation & Fume Hood Sashes',
        description: 'Deploy automated sash positioning and VAV airflow setbacks on 28 chemical fume hoods in Science Building laboratories during non-class hours (reducing baseline air exchange from 10 ACH to 4 ACH).',
        reason: 'Electricity represents 49.8% of total recorded footprint (5,212.5 kg CO2e), with laboratory exhaust fans accounting for 54% of continuous building draw.',
        expected_benefit: 'Estimated monthly reduction of 2,100 kWh (-875 kg CO2e / month) yielding $3,600 annual utility savings.',
        difficulty: 'Medium',
        priority: 'High',
        references: [
          'ASHRAE Standard 90.1-2022 (Energy Standard for Sites and Buildings)',
          'EPA Laboratories for the 21st Century (Labs21) Best Practice Guide',
          'DOE Smart Labs Accelerator Implementation Roadmap',
        ],
        status: 'In Progress',
        created_at: '2024-11-20T10:10:00.000Z',
      },
      {
        id: 2,
        calculation_id: 1,
        title: 'Campus Transit Electrification & Route Optimization',
        description: 'Transition 2 of the 4 diesel transit shuttles to 18-passenger electric minibuses and implement GPS telematics to eliminate idle dwell times at student drop-offs.',
        reason: 'Transportation is the second largest driver at 35.7% (3,738 kg CO2e) with diesel combustion emitting 0.890 kg CO2e per vehicle-km.',
        expected_benefit: 'Cuts transit emissions by 48% (-1,794 kg CO2e / month) while lowering fuel expenditure.',
        difficulty: 'High',
        priority: 'High',
        references: [
          'EPA Clean School Bus / Transit Fleet Technical Guidance',
          'Federal Transit Administration (FTA) Zero-Emission Fleet Playbook',
        ],
        status: 'Planned',
        created_at: '2024-11-20T10:10:00.000Z',
      },
      {
        id: 3,
        calculation_id: 1,
        title: 'Dining Hall Organics Aerobic Composting & Pre-Consumer Audit',
        description: 'Divert 100% of cafeteria pre-consumer preparation scrap and post-consumer food waste to on-campus aerobic compost tumblers instead of landfill tipping.',
        reason: 'Anaerobic decomposition of food waste in municipal landfills generates potent fugitive methane with an EPA WARM factor of 1.15 kg CO2e/kg.',
        expected_benefit: 'Reduces food waste footprint from +517.5 kg CO2e down to +36 kg CO2e (93% reduction in waste category emissions).',
        difficulty: 'Low',
        priority: 'Medium',
        references: [
          'EPA Food Recovery Hierarchy & Waste Reduction Model (WARM v15)',
          'US Composting Council Institutional Operations Standard',
        ],
        status: 'Completed',
        created_at: '2024-11-20T10:10:00.000Z',
      },
    ];

    // ── Seed Simulation Scenarios ──────────────────────────────
    this.data.scenarios = [
      {
        id: 'scenario-a',
        name: 'Scenario A: Deep Electricity Retrofit',
        description: 'LED upgrade, smart chiller optimization, and high-efficiency heat pump installation.',
        is_template: true,
        adjustments: {
          electricity_percent: 25,
          transport_percent: 5,
          food_waste_percent: 10,
          plastic_waste_percent: 10,
          paper_waste_percent: 15,
        },
        estimated_cost_usd: 45000,
        payback_years: 2.8,
        calculated: {
          baseline_emissions_kg: 10459.1,
          simulated_emissions_kg: 8931.3,
          carbon_saved_kg: 1527.8,
          reduction_percentage: 14.6,
          electricity_savings_kg: 1303.1,
          transport_savings_kg: 186.9,
          waste_savings_kg: 37.8,
        },
        created_at: '2024-11-21T09:00:00.000Z',
      },
      {
        id: 'scenario-b',
        name: 'Scenario B: Fleet Transit Electrification',
        description: 'Replace diesel transit shuttles with electric minibuses and install campus charging hubs.',
        is_template: true,
        adjustments: {
          electricity_percent: 0,
          transport_percent: 50,
          food_waste_percent: 0,
          plastic_waste_percent: 0,
          paper_waste_percent: 0,
        },
        estimated_cost_usd: 85000,
        payback_years: 5.2,
        calculated: {
          baseline_emissions_kg: 10459.1,
          simulated_emissions_kg: 8590.1,
          carbon_saved_kg: 1869.0,
          reduction_percentage: 17.9,
          electricity_savings_kg: 0,
          transport_savings_kg: 1869.0,
          waste_savings_kg: 0,
        },
        created_at: '2024-11-21T09:00:00.000Z',
      },
      {
        id: 'scenario-c',
        name: 'Scenario C: Zero-Waste to Landfill Initiative',
        description: 'Aggressive dining hall composting, ban single-use plastics, and paperless campus workflows.',
        is_template: true,
        adjustments: {
          electricity_percent: 5,
          transport_percent: 0,
          food_waste_percent: 80,
          plastic_waste_percent: 60,
          paper_waste_percent: 75,
        },
        estimated_cost_usd: 12000,
        payback_years: 1.5,
        calculated: {
          baseline_emissions_kg: 10459.1,
          simulated_emissions_kg: 9382.4,
          carbon_saved_kg: 1076.7,
          reduction_percentage: 10.3,
          electricity_savings_kg: 260.6,
          transport_savings_kg: 0,
          waste_savings_kg: 816.1,
        },
        created_at: '2024-11-21T09:00:00.000Z',
      },
      {
        id: 'scenario-d',
        name: 'Scenario D: Combined Sustainability Masterplan',
        description: 'Holistic strategy combining efficiency retrofits, partial EV transit, and organics diversion.',
        is_template: true,
        adjustments: {
          electricity_percent: 30,
          transport_percent: 35,
          food_waste_percent: 50,
          plastic_waste_percent: 40,
          paper_waste_percent: 50,
        },
        estimated_cost_usd: 95000,
        payback_years: 3.4,
        calculated: {
          baseline_emissions_kg: 10459.1,
          simulated_emissions_kg: 6867.7,
          carbon_saved_kg: 3591.4,
          reduction_percentage: 34.3,
          electricity_savings_kg: 1563.8,
          transport_savings_kg: 1308.3,
          waste_savings_kg: 719.3,
        },
        created_at: '2024-11-21T09:00:00.000Z',
      },
    ];

    this.save();
    console.log('Database seeded successfully.');
  }

  // Prepared statement emulator compatible with database operations
  prepare(query) {
    const q = query.trim().replace(/\s+/g, ' ');

    return {
      all: (...params) => {
        if (q.includes('FROM emission_factors')) {
          return this.data.emission_factors;
        }

        if (q.includes('FROM campus_summary ORDER BY month')) {
          return [...this.data.campus_summary].sort((a, b) => a.month.localeCompare(b.month));
        }

        if (q.includes('FROM buildings')) {
          return this.data.buildings.map((b) => {
            const readings = (this.data.energy_readings || [])
              .filter((r) => r.building_id === b.id)
              .sort((a, b) => b.month.localeCompare(a.month));
            const latest = readings[0];
            return {
              ...b,
              latest_electricity: latest ? latest.electricity_kwh : 12000,
              latest_month: latest ? latest.month : '2026-10',
            };
          });
        }

        if (q.includes('FROM energy_readings WHERE building_id = ?')) {
          const buildingId = Number(params[0]);
          return this.data.energy_readings
            .filter((r) => r.building_id === buildingId)
            .sort((a, b) => a.month.localeCompare(b.month));
        }

        if (q.includes('FROM buildings b JOIN energy_readings e ON e.building_id = b.id WHERE e.month = ?')) {
          const month = params[0];
          const matched = this.data.energy_readings.filter((r) => r.month === month);
          return matched.map((r) => {
            const b = this.data.buildings.find((bld) => bld.id === r.building_id);
            return {
              name: b.name,
              type: b.type,
              sustainability_score: b.sustainability_score,
              electricity_kwh: r.electricity_kwh,
              natural_gas_therms: r.natural_gas_therms,
            };
          }).sort((a, b) => b.electricity_kwh - a.electricity_kwh);
        }

        if (q.includes('FROM ai_chat_history WHERE session_id = ?')) {
          const sid = params[0];
          return this.data.ai_chat_history.filter((h) => h.session_id === sid);
        }

        return [];
      },

      get: (...params) => {
        if (q.includes('FROM campus_summary ORDER BY month DESC LIMIT 1') || q.includes('FROM campus_summary ORDER BY month DESC')) {
          const sorted = [...this.data.campus_summary].sort((a, b) => b.month.localeCompare(a.month));
          return sorted[0] || null;
        }

        if (q.includes('SELECT * FROM campus_summary WHERE month = ?')) {
          const m = params[0];
          return this.data.campus_summary.find((s) => s.month === m) || null;
        }

        if (q.includes('SELECT * FROM buildings WHERE id = ?')) {
          const id = Number(params[0]);
          return this.data.buildings.find((b) => b.id === id) || null;
        }

        if (q.includes('SELECT * FROM energy_readings WHERE building_id = ? ORDER BY month DESC LIMIT 1')) {
          const id = Number(params[0]);
          const readings = this.data.energy_readings
            .filter((r) => r.building_id === id)
            .sort((a, b) => b.month.localeCompare(a.month));
          return readings[0] || null;
        }

        return null;
      },

      run: (...params) => {
        if (q.includes('INSERT INTO ai_chat_history')) {
          const [session_id, role, content] = params;
          this.data.ai_chat_history.push({
            id: this.data.ai_chat_history.length + 1,
            session_id,
            role,
            content,
            timestamp: new Date().toISOString(),
          });
          this.save();
          return { changes: 1 };
        }
        return { changes: 0 };
      },
    };
  }

  // ── High-Level Entity Helpers ─────────────────────────────────
  getActivities() {
    return [...this.data.campus_activities].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  getActivity(id) {
    return this.data.campus_activities.find((a) => a.id === Number(id)) || null;
  }

  saveActivity(activity) {
    if (activity.id) {
      const idx = this.data.campus_activities.findIndex((a) => a.id === Number(activity.id));
      if (idx !== -1) {
        this.data.campus_activities[idx] = {
          ...this.data.campus_activities[idx],
          ...activity,
          updated_at: new Date().toISOString(),
        };
        this.save();
        return this.data.campus_activities[idx];
      }
    }
    const newId = this.data.campus_activities.length > 0 ? Math.max(...this.data.campus_activities.map((a) => a.id)) + 1 : 1;
    const newActivity = {
      ...activity,
      id: newId,
      created_at: new Date().toISOString(),
    };
    this.data.campus_activities.unshift(newActivity);
    this.save();
    return newActivity;
  }

  deleteActivity(id) {
    const idx = this.data.campus_activities.findIndex((a) => a.id === Number(id));
    if (idx !== -1) {
      this.data.campus_activities.splice(idx, 1);
      this.save();
      return true;
    }
    return false;
  }

  getCalculations() {
    return [...this.data.carbon_calculations].sort((a, b) => new Date(b.calculated_at).getTime() - new Date(a.calculated_at).getTime());
  }

  getCalculation(id) {
    return this.data.carbon_calculations.find((c) => c.id === Number(id)) || null;
  }

  saveCalculation(calc) {
    const newId = this.data.carbon_calculations.length > 0 ? Math.max(...this.data.carbon_calculations.map((c) => c.id)) + 1 : 1;
    const newCalc = {
      ...calc,
      id: newId,
      calculated_at: new Date().toISOString(),
    };
    this.data.carbon_calculations.unshift(newCalc);
    this.save();
    return newCalc;
  }

  getRecommendations(calculationId = null) {
    if (calculationId) {
      return this.data.ai_recommendations.filter((r) => r.calculation_id === Number(calculationId));
    }
    return this.data.ai_recommendations;
  }

  saveRecommendations(recs) {
    const startId = this.data.ai_recommendations.length > 0 ? Math.max(...this.data.ai_recommendations.map((r) => r.id)) + 1 : 1;
    const mapped = recs.map((r, idx) => ({
      ...r,
      id: startId + idx,
      status: r.status || 'Planned',
      created_at: new Date().toISOString(),
    }));
    this.data.ai_recommendations.unshift(...mapped);
    this.save();
    return mapped;
  }

  updateRecommendationStatus(id, status) {
    const rec = this.data.ai_recommendations.find((r) => r.id === Number(id));
    if (rec) {
      rec.status = status;
      rec.updated_at = new Date().toISOString();
      this.save();
      return rec;
    }
    return null;
  }

  getScenarios() {
    return this.data.scenarios;
  }

  getScenario(id) {
    return this.data.scenarios.find((s) => s.id === id) || null;
  }

  saveScenario(scenario) {
    const id = scenario.id || `scenario-${Date.now()}`;
    const idx = this.data.scenarios.findIndex((s) => s.id === id);
    const item = {
      ...scenario,
      id,
      updated_at: new Date().toISOString(),
      created_at: scenario.created_at || new Date().toISOString(),
    };
    if (idx !== -1) {
      this.data.scenarios[idx] = item;
    } else {
      this.data.scenarios.push(item);
    }
    this.save();
    return item;
  }

  deleteScenario(id) {
    const idx = this.data.scenarios.findIndex((s) => s.id === id);
    if (idx !== -1) {
      this.data.scenarios.splice(idx, 1);
      this.save();
      return true;
    }
    return false;
  }

  saveScenarioAnalysis(analysis) {
    const id = this.data.scenario_analyses.length + 1;
    const item = {
      ...analysis,
      id,
      created_at: new Date().toISOString(),
    };
    this.data.scenario_analyses.unshift(item);
    this.save();
    return item;
  }

  getLatestScenarioAnalysis() {
    return this.data.scenario_analyses[0] || null;
  }

  // ── Buildings CRUD ──────────────────────────────────────────────
  getBuildings() {
    return this.data.buildings.map((b) => {
      const readings = (this.data.energy_readings || [])
        .filter((r) => r.building_id === b.id)
        .sort((a, x) => x.month.localeCompare(a.month));
      const latest = readings[0];
      return {
        ...b,
        latest_electricity: latest ? latest.electricity_kwh : null,
        latest_month: latest ? latest.month : null,
      };
    });
  }

  getBuilding(id) {
    const numId = Number(id);
    const b = this.data.buildings.find((bld) => bld.id === numId);
    if (!b) return null;
    const readings = (this.data.energy_readings || [])
      .filter((r) => r.building_id === numId)
      .sort((a, x) => a.month.localeCompare(x.month));
    return { building: b, readings };
  }

  createBuilding(data) {
    const newId = this.data.buildings.length > 0 ? Math.max(...this.data.buildings.map((b) => b.id)) + 1 : 1;
    const newBld = {
      id: newId,
      name: data.name,
      type: data.type || 'academic',
      occupants: Number(data.occupants) || 400,
      area_sqft: Number(data.area_sqft) || 25000,
      floors: Number(data.floors) || 3,
      solar_panels: Number(data.solar_panels) || 0,
      sustainability_score: Number(data.sustainability_score) || 75,
    };
    this.data.buildings.push(newBld);
    this.save();
    return newBld;
  }

  updateBuilding(id, data) {
    const numId = Number(id);
    const idx = this.data.buildings.findIndex((b) => b.id === numId);
    if (idx === -1) return null;
    this.data.buildings[idx] = { ...this.data.buildings[idx], ...data, id: numId };
    this.save();
    return this.getBuilding(numId);
  }

  deleteBuilding(id) {
    const numId = Number(id);
    const idx = this.data.buildings.findIndex((b) => b.id === numId);
    if (idx === -1) return false;
    this.data.buildings.splice(idx, 1);
    this.save();
    return true;
  }

  // ── Action Details Update ───────────────────────────────────────
  updateActionDetails(id, details) {
    const rec = this.data.ai_recommendations.find((r) => r.id === Number(id));
    if (!rec) return null;
    if (details.responsible_department !== undefined) rec.responsible_department = details.responsible_department;
    if (details.target_completion_date !== undefined) rec.target_completion_date = details.target_completion_date;
    if (details.status !== undefined) rec.status = details.status;
    if (details.actual_measured_reduction_kg !== undefined) {
      rec.actual_measured_reduction_kg = Number(details.actual_measured_reduction_kg);
    }
    rec.updated_at = new Date().toISOString();
    this.save();
    return rec;
  }

  // ── Targets CRUD ────────────────────────────────────────────────
  getTargets() {
    return this.data.sustainability_targets || [];
  }

  createTarget(data) {
    const list = this.data.sustainability_targets || [];
    const newId = list.length > 0 ? Math.max(...list.map((t) => t.id)) + 1 : 1;
    const baseKg = Number(data.baseline_emissions_kg) || 10000;
    const redPct = Number(data.target_reduction_percentage) || 30;
    const targetKg = Number(data.target_emissions_kg) || Math.round(baseKg * (1 - redPct / 100) * 10) / 10;
    const item = {
      id: newId,
      target_description: data.target_description,
      baseline_emissions_kg: baseKg,
      target_reduction_percentage: redPct,
      target_emissions_kg: targetKg,
      start_date: data.start_date || new Date().toISOString().slice(0, 10),
      deadline: data.deadline || '2030-12-31',
      current_progress_percentage: Number(data.current_progress_percentage) || 0,
      status: data.status || 'on_track',
      created_at: new Date().toISOString(),
    };
    list.push(item);
    this.data.sustainability_targets = list;
    this.save();
    return item;
  }

  updateTargetProgress(id, progress, status = 'on_track') {
    const list = this.data.sustainability_targets || [];
    const t = list.find((item) => item.id === Number(id));
    if (!t) return null;
    t.current_progress_percentage = Number(progress);
    t.status = status;
    t.updated_at = new Date().toISOString();
    this.save();
    return t;
  }

  // ── Statistical Anomaly Detection (>= 3 months baseline required) ─
  detectStatisticalAnomalies(thresholdPct = 20) {
    const alerts = [];
    for (const b of this.data.buildings) {
      const readings = (this.data.energy_readings || [])
        .filter((r) => r.building_id === b.id)
        .sort((a, x) => a.month.localeCompare(x.month));
      if (readings.length < 4) continue; // Require >=3 prior baseline months + current

      const prior = readings.slice(0, -1);
      const latest = readings[readings.length - 1];
      const baselineAvg = prior.reduce((s, r) => s + Number(r.electricity_kwh || 0), 0) / prior.length;
      if (baselineAvg <= 0) continue;

      const pctChange = Math.round(((latest.electricity_kwh - baselineAvg) / baselineAvg) * 1000) / 10;
      if (Math.abs(pctChange) >= thresholdPct) {
        alerts.push({
          id: alerts.length + 1,
          building_id: b.id,
          building_name: b.name,
          activity_category: 'electricity',
          previous_consumption: Math.round(baselineAvg),
          current_consumption: latest.electricity_kwh,
          percentage_change: pctChange,
          percentage_deviation: pctChange,
          severity: Math.abs(pctChange) >= 35 ? 'high' : 'medium',
          detection_method: 'Historical Baseline Statistical Deviation (Z-Threshold ±20%)',
          alert_description: `${b.name} (${latest.month}) recorded ${latest.electricity_kwh.toLocaleString()} kWh vs ${Math.round(baselineAvg).toLocaleString()} kWh historical average (${pctChange > 0 ? '+' : ''}${pctChange}%).`,
          ai_hypothesis:
            pctChange > 0
              ? 'Hypothesis (unverified): Possible HVAC schedule override, chiller staging fault, or seasonal academic peak load.'
              : 'Hypothesis (unverified): Possible partial shutdown, holiday occupancy drop, or submeter reporting gap.',
          status: 'active',
          created_date: new Date().toISOString(),
        });
      }
    }
    return alerts;
  }

  // ── Users in Fallback Store ─────────────────────────────────────
  findUserByEmail(email) {
    return (this.data.users || []).find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  findUserById(id) {
    return (this.data.users || []).find((u) => u.id === Number(id)) || null;
  }

  createUser(user) {
    const users = this.data.users || [];
    const newId = users.length > 0 ? Math.max(...users.map((u) => u.id)) + 1 : 100;
    const record = { ...user, id: newId, created_at: new Date().toISOString() };
    users.push(record);
    this.data.users = users;
    this.save();
    return record;
  }

  pragma() {}
  exec() {}
  transaction(fn) {
    return fn;
  }
}

export const db = new PureDataStore();
