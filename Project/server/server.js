import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { mySQLService } from './db_mysql.js';
import { closePool } from './mysql_pool.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Automatically load .env if present (never overwriting existing process.env)
try {
  if (process.loadEnvFile) {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }
  }
} catch {
  // Silent fallback when .env is absent
}

// Initial MySQL 8.0 connection probe (awaited before accepting requests)
const initialDbHealthPromise = mySQLService
  .checkHealth()
  .then((health) => {
    if (health.connected) {
      console.log(`[MySQL 8.0] Connected successfully to ${health.database_name} (${health.tables_count} tables).`);
    } else {
      console.warn(
        `[MySQL 8.0 Notice] ${health.error || 'Awaiting credentials'} | Storage Mode: ${health.storage_mode}`
      );
    }
    return health;
  })
  .catch(() => null);

const app = express();

// ── Security: Local CORS & JSON Body Limit ──────────────────────
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// ── Security: Sliding-Window Rate Limiter ───────────────────────
const rateWindowMap = new Map();
function rateLimitMiddleware(req, res, next) {
  const ip = req.ip || '127.0.0.1';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 300;
  const entry = rateWindowMap.get(ip) || { count: 0, start: now };
  if (now - entry.start > windowMs) {
    entry.count = 1;
    entry.start = now;
  } else {
    entry.count += 1;
  }
  rateWindowMap.set(ip, entry);
  if (entry.count > maxRequests) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly before retrying.' });
  }
  next();
}
app.use('/api/', rateLimitMiddleware);

// ── Security: JWT Authentication Helpers & Middleware ───────────
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

function signAuthToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role || 'viewer', name: user.name },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

// ── AI Router & Gemini Client (Key strictly from .env) ──────────
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL_NAME = 'gemini-flash-lite-latest';
let genAI = null;
let geminiModel = null;
let lastAiSuccessTime = null;
let lastAiError = null;

if (GEMINI_API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    geminiModel = genAI.getGenerativeModel({ model: GEMINI_MODEL_NAME });
    console.log(`Gemini AI client initialized with ${GEMINI_MODEL_NAME}.`);
  } catch (err) {
    lastAiError = err.message;
    console.warn('Gemini initialization note:', err.message);
  }
} else {
  lastAiError = 'GEMINI_API_KEY not configured in server/.env';
  console.warn('[Gemini Notice]', lastAiError);
}

function withTimeout(promise, ms = 15000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Gemini request timed out after ${ms}ms`)), ms)),
  ]);
}

// ── Verified Reference Registry (Anti-Fabrication Guard) ────────
export const VERIFIED_REFERENCES = [
  'ASHRAE Standard 90.1-2022 (Energy Standard for Sites and Buildings)',
  'EPA eGRID 2024 Power Profiler & Subregion Output Emission Rates',
  'EPA Waste Reduction Model (WARM) v15 Documentation',
  'EPA Laboratories for the 21st Century (Labs21) Best Practice Guide',
  'EPA Energy Star Guidelines for Higher Education',
  'Federal Transit Administration (FTA) Zero-Emission Fleet Playbook',
  'ISO 50001 Energy Management Systems',
  'ISO 14064-1 Greenhouse Gas Inventories Standard',
  'US Composting Council Institutional Organics Guidelines',
  'DOE Smart Energy Analytics Campaign',
  'UK DESNZ / DEFRA 2024 Greenhouse Gas Conversion Factors',
  'Central Electricity Authority (CEA) India CO2 Baseline Database v19',
];

function validateCitations(refs) {
  if (!Array.isArray(refs) || refs.length === 0) {
    return ['Unverified / General engineering guidance (no verified citation supplied)'];
  }
  return refs.map((r) => {
    const str = String(r).trim();
    const matched = VERIFIED_REFERENCES.find(
      (vr) =>
        vr.toLowerCase().includes(str.toLowerCase().slice(0, 12)) ||
        str.toLowerCase().includes(vr.split(' ')[0].toLowerCase())
    );
    if (matched && !str.startsWith('http')) return str;
    return `${str} [Unverified external reference — requires institutional review]`;
  });
}

// ── Approved Tool Definitions (Strict Allow-List: 9 Tools) ──────
export const APPROVED_TOOLS = [
  'calculate_electricity_emissions',
  'calculate_transport_emissions',
  'calculate_waste_emissions',
  'calculate_total_emissions',
  'get_emission_breakdown',
  'compare_building_emissions',
  'analyze_emission_trends',
  'simulate_emission_reduction',
  'get_sustainability_metrics',
];

// ── Deterministic Emission Factor Registry & Calculator Engine ──
export const REGIONAL_EMISSION_FACTORS = {
  US_EGRID: {
    code: 'US_EGRID',
    name: 'US Average (EPA eGRID 2024)',
    electricity: 0.417,
    unit: 'kg CO2e/kWh',
    source: 'EPA eGRID 2024 Subregion US Average',
    publication_year: 2024,
    methodology: 'Location-Based Grid Average',
    reporting_boundary: 'Scope 2 Purchased Electricity',
    verification_status: 'verified_reference',
    uncertainty: '±3.5%',
  },
  UK_DEFRA: {
    code: 'UK_DEFRA',
    name: 'United Kingdom (DEFRA / DESNZ 2024)',
    electricity: 0.20705,
    unit: 'kg CO2e/kWh',
    source: 'UK DESNZ 2024 GHG Conversion Factors',
    publication_year: 2024,
    methodology: 'Generation + T&D Location-Based',
    reporting_boundary: 'Scope 2 Purchased Electricity',
    verification_status: 'verified_reference',
    uncertainty: '±2.8%',
  },
  EU_AVERAGE: {
    code: 'EU_AVERAGE',
    name: 'European Union (EEA 2024)',
    electricity: 0.23,
    unit: 'kg CO2e/kWh',
    source: 'European Environment Agency (EEA)',
    publication_year: 2024,
    methodology: 'EU-27 Composite Grid Intensity',
    reporting_boundary: 'Scope 2 Purchased Electricity',
    verification_status: 'demonstration_factor',
    uncertainty: '±4.0%',
  },
  INDIA_CEA: {
    code: 'INDIA_CEA',
    name: 'India National Grid (CEA v19 Reference)',
    electricity: 0.716,
    unit: 'kg CO2e/kWh',
    source: 'Central Electricity Authority (CEA India v19 Weighted Average)',
    publication_year: 2023,
    methodology: 'Weighted Average Grid Emission Factor (Incl. RES)',
    reporting_boundary: 'Scope 2 Purchased Electricity',
    verification_status: 'demonstration_factor',
    uncertainty: '±4.5%',
  },
  GLOBAL_DEFAULT: {
    code: 'GLOBAL_DEFAULT',
    name: 'Global Average (IEA 2023)',
    electricity: 0.436,
    unit: 'kg CO2e/kWh',
    source: 'International Energy Agency (IEA)',
    publication_year: 2023,
    methodology: 'Global Electricity Grid Average',
    reporting_boundary: 'Scope 2 Purchased Electricity',
    verification_status: 'demonstration_factor',
    uncertainty: '±5.0%',
  },
};

export const EMISSION_FACTORS = {
  electricity_grid: 0.417,

  // Transportation Distance-Based (kg CO2e / km)
  transport_passenger_car_petrol: 0.17,
  transport_passenger_car_diesel: 0.171,
  transport_passenger_car_electric: 0.053,
  transport_passenger_car_cng: 0.145,
  transport_campus_shuttle_diesel: 0.89,
  transport_campus_shuttle_electric: 0.28,
  transport_motorcycle_twowheeler: 0.082,
  transport_utility_van_delivery: 0.245,

  // Transportation Fuel-Consumption-Based (kg CO2e / liter, EPA GHG Hub)
  fuel_diesel_liter: 2.68,
  fuel_petrol_liter: 2.31,
  fuel_cng_liter: 2.02,

  // Waste (kg CO2e / kg, EPA WARM v15)
  waste_food_landfill: 1.15,
  waste_food_compost: 0.08,
  waste_food_digestion: -0.12,

  waste_plastic_landfill: 0.04,
  waste_plastic_incineration: 1.85,
  waste_plastic_recycled: -1.2,

  waste_paper_landfill: 1.28,
  waste_paper_recycled: -0.85,

  waste_general_landfill: 0.587,
  waste_general_wte: 0.42,
  waste_general_recycled: -0.183,
};

export function validateActivityInputs(activityData) {
  const errors = [];
  if (!activityData || typeof activityData !== 'object') {
    return ['activity_data object is required'];
  }
  const elec = activityData.electricity || {};
  const trans = activityData.transportation || {};
  const waste = activityData.waste || {};

  const nonNegChecks = [
    ['electricity.consumption_kwh', elec.consumption_kwh],
    ['transportation.distance_km', trans.distance_km],
    ['transportation.fuel_liters', trans.fuel_liters],
    ['transportation.vehicle_count', trans.vehicle_count],
    ['waste.food_waste_kg', waste.food_waste_kg],
    ['waste.plastic_waste_kg', waste.plastic_waste_kg],
    ['waste.paper_waste_kg', waste.paper_waste_kg],
    ['waste.general_waste_kg', waste.general_waste_kg],
  ];

  for (const [field, val] of nonNegChecks) {
    if (val !== undefined && val !== null && val !== '') {
      const n = Number(val);
      if (Number.isNaN(n) || n < 0) {
        errors.push(`${field} must be a non-negative number`);
      }
    }
  }
  return errors;
}

export function calculateElectricityDeterministic(kwh = 0, regionCode = 'US_EGRID', buildingName = 'Campus Building') {
  const regionProfile = REGIONAL_EMISSION_FACTORS[regionCode] || REGIONAL_EMISSION_FACTORS.US_EGRID;
  const safeKwh = Math.max(0, Number(kwh) || 0);
  const factor = regionProfile.electricity;
  const emissions = Math.round(safeKwh * factor * 10) / 10;
  return {
    consumption_kwh: safeKwh,
    emissions_kg_co2e: emissions,
    factor,
    factor_unit: regionProfile.unit,
    region_code: regionProfile.code,
    region_name: regionProfile.name,
    publication_year: regionProfile.publication_year,
    methodology: regionProfile.methodology,
    verification_status: regionProfile.verification_status,
    formula: `${safeKwh.toLocaleString()} kWh × ${factor} ${regionProfile.unit}`,
    source_description: `${buildingName} Grid Meter (${regionProfile.source}, ${regionProfile.publication_year})`,
  };
}

export function calculateTransportDeterministic(transportation = {}) {
  const distanceKm = Math.max(0, Number(transportation.distance_km) || 0);
  const fuelLiters = Math.max(0, Number(transportation.fuel_liters) || 0);
  const vehicleCount = Math.max(1, Number(transportation.vehicle_count) || 1);
  const category = transportation.vehicle_category || 'campus_shuttle';
  const fuel = transportation.fuel_type || 'diesel';
  const explicitMethod = transportation.calculation_method;

  // Support fuel-consumption method without double counting distance
  const useFuelMethod =
    fuel !== 'electric' &&
    (explicitMethod === 'fuel' || (fuelLiters > 0 && distanceKm === 0));

  if (useFuelMethod) {
    const fuelKey = `fuel_${fuel}_liter`;
    const factor = EMISSION_FACTORS[fuelKey] || EMISSION_FACTORS.fuel_diesel_liter;
    const emissions = Math.round(fuelLiters * factor * 10) / 10;
    return {
      calculation_method: 'fuel',
      distance_km: distanceKm,
      fuel_liters: fuelLiters,
      vehicle_count: vehicleCount,
      vehicle_category: category,
      fuel_type: fuel,
      emissions_kg_co2e: emissions,
      factor,
      factor_unit: 'kg CO2e/L',
      formula: `${fuelLiters.toLocaleString()} L (${fuel}) × ${factor} kg CO2e/L [Fuel-Based Scope 1]`,
      source_description: `${category} (${fuel}) Fuel Consumption Logs (EPA GHG Hub)`,
    };
  }

  let transportKey = `transport_${category}_${fuel}`;
  if (!EMISSION_FACTORS[transportKey]) {
    if (category === 'campus_shuttle') {
      transportKey = fuel === 'electric' ? 'transport_campus_shuttle_electric' : 'transport_campus_shuttle_diesel';
    } else if (category === 'motorcycle') {
      transportKey = 'transport_motorcycle_twowheeler';
    } else if (category === 'utility_van') {
      transportKey = 'transport_utility_van_delivery';
    } else {
      transportKey =
        fuel === 'diesel'
          ? 'transport_passenger_car_diesel'
          : fuel === 'electric'
          ? 'transport_passenger_car_electric'
          : fuel === 'cng'
          ? 'transport_passenger_car_cng'
          : 'transport_passenger_car_petrol';
    }
  }
  const factor = EMISSION_FACTORS[transportKey] || 0.17;
  const emissions = Math.round(distanceKm * factor * 10) / 10;

  return {
    calculation_method: 'distance',
    distance_km: distanceKm,
    fuel_liters: fuelLiters,
    vehicle_count: vehicleCount,
    vehicle_category: category,
    fuel_type: fuel,
    emissions_kg_co2e: emissions,
    factor,
    factor_unit: 'kg CO2e/km',
    formula: `${distanceKm.toLocaleString()} km × ${factor} kg CO2e/km [Distance-Based]`,
    source_description: `${category} (${fuel}) Fleet Logs (EPA SmartWay / GHG Hub)`,
  };
}

export function calculateWasteDeterministic(waste = {}) {
  const foodKg = Math.max(0, Number(waste.food_waste_kg) || 0);
  const plasticKg = Math.max(0, Number(waste.plastic_waste_kg) || 0);
  const paperKg = Math.max(0, Number(waste.paper_waste_kg) || 0);
  const generalKg = Math.max(0, Number(waste.general_waste_kg) || 0);
  const disposalMethod = (waste.disposal_method || 'landfill').toLowerCase();

  let foodFactor = EMISSION_FACTORS.waste_food_landfill;
  let plasticFactor = EMISSION_FACTORS.waste_plastic_landfill;
  let paperFactor = EMISSION_FACTORS.waste_paper_landfill;
  let generalFactor = EMISSION_FACTORS.waste_general_landfill;

  if (disposalMethod === 'compost') {
    foodFactor = EMISSION_FACTORS.waste_food_compost;
    plasticFactor = EMISSION_FACTORS.waste_plastic_landfill;
    paperFactor = EMISSION_FACTORS.waste_paper_recycled;
    generalFactor = EMISSION_FACTORS.waste_general_landfill;
  } else if (disposalMethod === 'recycled') {
    foodFactor = EMISSION_FACTORS.waste_food_compost;
    plasticFactor = EMISSION_FACTORS.waste_plastic_recycled;
    paperFactor = EMISSION_FACTORS.waste_paper_recycled;
    generalFactor = EMISSION_FACTORS.waste_general_recycled;
  } else if (disposalMethod === 'waste_to_energy' || disposalMethod === 'wte') {
    foodFactor = EMISSION_FACTORS.waste_food_landfill;
    plasticFactor = EMISSION_FACTORS.waste_plastic_incineration;
    paperFactor = EMISSION_FACTORS.waste_paper_landfill;
    generalFactor = EMISSION_FACTORS.waste_general_wte;
  }

  let avoidedEmissionsKg = 0;
  if (foodFactor < 0) avoidedEmissionsKg += Math.abs(foodKg * foodFactor);
  if (plasticFactor < 0) avoidedEmissionsKg += Math.abs(plasticKg * plasticFactor);
  if (paperFactor < 0) avoidedEmissionsKg += Math.abs(paperKg * paperFactor);
  if (generalFactor < 0) avoidedEmissionsKg += Math.abs(generalKg * generalFactor);
  avoidedEmissionsKg = Math.round(avoidedEmissionsKg * 10) / 10;

  const grossWasteEmissions =
    Math.round(
      ((foodFactor > 0 ? foodKg * foodFactor : 0) +
        (plasticFactor > 0 ? plasticKg * plasticFactor : 0) +
        (paperFactor > 0 ? paperKg * paperFactor : 0) +
        (generalFactor > 0 ? generalKg * generalFactor : 0)) *
        10
    ) / 10;

  const netWasteEmissions = Math.max(0, Math.round((grossWasteEmissions - avoidedEmissionsKg) * 10) / 10);

  return {
    total_waste_kg: foodKg + plasticKg + paperKg + generalKg,
    food_waste_kg: foodKg,
    plastic_waste_kg: plasticKg,
    paper_waste_kg: paperKg,
    general_waste_kg: generalKg,
    disposal_method: disposalMethod,
    emissions_kg_co2e: netWasteEmissions,
    gross_emissions_kg: grossWasteEmissions,
    avoided_emissions_kg: avoidedEmissionsKg,
    food_emissions_kg: Math.round(foodKg * foodFactor * 10) / 10,
    plastic_emissions_kg: Math.round(plasticKg * plasticFactor * 10) / 10,
    paper_emissions_kg: Math.round(paperKg * paperFactor * 10) / 10,
    general_emissions_kg: Math.round(generalKg * generalFactor * 10) / 10,
    factors: {
      food: foodFactor,
      plastic: plasticFactor,
      paper: paperFactor,
      general: generalFactor,
    },
    formula: `Gross ${grossWasteEmissions} kg - Avoided Recycling Credits ${avoidedEmissionsKg} kg`,
    source_description: `Campus Solid Waste (${disposalMethod}) (EPA WARM v15)`,
  };
}

export function calculateDeterministicImpact(activityData, regionCode = 'US_EGRID', previousCalculations = []) {
  const electricity = activityData.electricity || {};
  const transportation = activityData.transportation || {};
  const waste = activityData.waste || {};

  const targetRegionCode = regionCode || activityData.region_code || 'US_EGRID';
  const regionProfile = REGIONAL_EMISSION_FACTORS[targetRegionCode] || REGIONAL_EMISSION_FACTORS.US_EGRID;

  const elecResult = calculateElectricityDeterministic(
    electricity.consumption_kwh,
    targetRegionCode,
    electricity.building_name || 'Campus Building'
  );
  const transResult = calculateTransportDeterministic(transportation);
  const wasteResult = calculateWasteDeterministic(waste);

  const grossTotalKg =
    Math.round((elecResult.emissions_kg_co2e + transResult.emissions_kg_co2e + wasteResult.gross_emissions_kg) * 10) / 10;
  const avoidedEmissionsKg = wasteResult.avoided_emissions_kg;
  const netTotalKg = Math.max(0, Math.round((grossTotalKg - avoidedEmissionsKg) * 10) / 10);
  const netTotalTonnes = Math.round((netTotalKg / 1000) * 100) / 100;

  const safeGross = grossTotalKg > 0 ? grossTotalKg : 1;
  const elecPct = Math.round((elecResult.emissions_kg_co2e / safeGross) * 1000) / 10;
  const transPct = Math.round((transResult.emissions_kg_co2e / safeGross) * 1000) / 10;
  const wastePct = Math.max(0, Math.round((100 - elecPct - transPct) * 10) / 10);

  let highest = {
    category: 'Electricity',
    percentage: elecPct,
    emissions_kg_co2e: elecResult.emissions_kg_co2e,
    details: `${elecResult.consumption_kwh.toLocaleString()} kWh @ ${electricity.building_name || 'Campus'} (${regionProfile.name})`,
  };
  if (transResult.emissions_kg_co2e > elecResult.emissions_kg_co2e && transResult.emissions_kg_co2e > wasteResult.gross_emissions_kg) {
    highest = {
      category: 'Transportation',
      percentage: transPct,
      emissions_kg_co2e: transResult.emissions_kg_co2e,
      details: `${transResult.calculation_method === 'fuel' ? `${transResult.fuel_liters} L` : `${transResult.distance_km} km`} (${transResult.vehicle_category} ${transResult.fuel_type})`,
    };
  } else if (wasteResult.gross_emissions_kg > elecResult.emissions_kg_co2e && wasteResult.gross_emissions_kg > transResult.emissions_kg_co2e) {
    highest = {
      category: 'Waste',
      percentage: wastePct,
      emissions_kg_co2e: wasteResult.gross_emissions_kg,
      details: `${wasteResult.total_waste_kg.toLocaleString()} kg (${wasteResult.disposal_method})`,
    };
  }

  let comparison = null;
  if (Array.isArray(previousCalculations) && previousCalculations.length > 0) {
    const prev = previousCalculations[0];
    const prevTotal = Number(prev.total_kg_co2e || prev.net_emissions_kg || 0);
    if (prevTotal > 0) {
      const delta = Math.round((netTotalKg - prevTotal) * 10) / 10;
      const deltaPct = Math.round((delta / prevTotal) * 1000) / 10;
      comparison = {
        previous_id: prev.id,
        previous_total_kg: prevTotal,
        previous_date: prev.calculated_at,
        delta_kg: delta,
        delta_percentage: deltaPct,
      };
    }
  }

  return {
    region_code: regionProfile.code,
    region_name: regionProfile.name,
    accounting_boundary: 'GHG Protocol Corporate Standard (Scope 1 + Scope 2 + Scope 3 Category 5)',
    gross_emissions_kg: grossTotalKg,
    avoided_emissions_kg: avoidedEmissionsKg,
    uncertainty_rating: `${regionProfile.uncertainty} (${regionProfile.verification_status === 'verified_reference' ? 'Tier 1 Verified Reference' : 'Demonstration Regional Factor'})`,
    total_kg_co2e: netTotalKg,
    total_tonnes_co2e: netTotalTonnes,
    breakdown: {
      electricity: { ...elecResult, percentage: elecPct },
      transportation: { ...transResult, percentage: transPct },
      waste: { ...wasteResult, percentage: wastePct },
    },
    highest_contributor: highest,
    comparison_with_previous: comparison,
  };
}

// ── API ROUTES ──────────────────────────────────────────────────

// 0. Genuine Database Health Check
app.get('/api/health/database', async (_req, res) => {
  const health = await mySQLService.checkHealth();
  res.status(health.connected ? 200 : 503).json(health);
});

// ── AUTHENTICATION & USER MANAGEMENT ────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  try {
    const user = await mySQLService.registerUser({ name, email, password, role });
    const token = signAuthToken(user);
    res.status(201).json({ user, token, message: 'User registered successfully' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  try {
    const user = await mySQLService.loginUser({ email, password });
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });
    const token = signAuthToken(user);
    res.json({ user, token, message: 'Login successful' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ success: true, message: 'Session terminated cleanly' });
});

app.get('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const user = await mySQLService.getUserProfile(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 1. Activity Records CRUD
app.get('/api/activities', async (_req, res) => {
  try {
    const activities = await mySQLService.getActivities();
    res.json(activities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/activities/:id', async (req, res) => {
  try {
    const activity = await mySQLService.getActivity(req.params.id);
    if (!activity) return res.status(404).json({ error: 'Activity record not found' });
    res.json(activity);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/activities', async (req, res) => {
  const validationErrors = validateActivityInputs(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ error: validationErrors.join('; ') });
  }
  try {
    const saved = await mySQLService.saveActivity(req.body);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save activity record', details: err.message });
  }
});

app.put('/api/activities/:id', async (req, res) => {
  const validationErrors = validateActivityInputs(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ error: validationErrors.join('; ') });
  }
  try {
    const updated = await mySQLService.updateActivity(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Activity record not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update activity record', details: err.message });
  }
});

app.delete('/api/activities/:id', async (req, res) => {
  try {
    await mySQLService.deleteActivity(req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Impact Carbon Calculator & Emission Factors
app.get('/api/emission-factors/regions', (_req, res) => {
  res.json({
    default_region: 'US_EGRID',
    regions: Object.values(REGIONAL_EMISSION_FACTORS),
  });
});

app.post('/api/calculate/impact', async (req, res) => {
  const activity_data = req.body.activity_data || (req.body.electricity ? req.body : null);
  const save_to_history = req.body.save_to_history ?? true;
  const region_code = req.body.region_code || activity_data?.region_code || 'US_EGRID';
  const title = req.body.title;

  const validationErrors = validateActivityInputs(activity_data);
  if (validationErrors.length > 0) {
    return res.status(400).json({ error: validationErrors.join('; ') });
  }

  try {
    const prevCalcs = await mySQLService.getCalculations();
    const results = calculateDeterministicImpact(activity_data, region_code, prevCalcs);

    let savedRecord = null;
    if (save_to_history) {
      savedRecord = await mySQLService.saveCalculation({
        title: title || activity_data.title || `Campus Audit ${new Date().toISOString().slice(0, 10)}`,
        activity_id: activity_data.id || null,
        reporting_period: activity_data.reporting_period || new Date().toISOString().slice(0, 7),
        activity_data,
        ...results,
      });
    }

    res.json({
      calculation: savedRecord || results,
      results,
      storage_mode: mySQLService.getStorageMode(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/calculations', async (_req, res) => {
  try {
    const calcs = await mySQLService.getCalculations();
    res.json(calcs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/calculations/:id', async (req, res) => {
  try {
    const calc = await mySQLService.getCalculation(req.params.id);
    if (!calc) return res.status(404).json({ error: 'Calculation not found' });
    res.json(calc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Gemini AI Recommendations Generation (With Citation Registry Check)
app.post('/api/ai/impact-recommendations', async (req, res) => {
  const { calculation_id } = req.body || {};
  let calc = req.body.calculation_results || req.body.calculation || req.body.results;

  if (calculation_id) {
    const found = await mySQLService.getCalculation(calculation_id);
    if (found) calc = found;
  }

  if (!calc) {
    return res.status(400).json({ error: 'Valid calculation data is required for AI recommendations' });
  }

  const promptContext = `
CAMPUS AUDIT RESULTS:
- Accounting Region: ${calc.region_name || 'US Average (EPA eGRID 2024)'}
- Net Emissions: ${calc.total_kg_co2e} kg CO2e (${calc.total_tonnes_co2e} metric tonnes)
- Gross Emissions: ${calc.gross_emissions_kg ?? calc.total_kg_co2e} kg CO2e | Avoided Recycling Credits: ${calc.avoided_emissions_kg ?? 0} kg CO2e
- Highest Contributor: ${calc.highest_contributor?.category} (${calc.highest_contributor?.percentage}% of total)
- Electricity: ${calc.breakdown?.electricity?.consumption_kwh} kWh -> ${calc.breakdown?.electricity?.emissions_kg_co2e} kg CO2e (${calc.breakdown?.electricity?.percentage}%)
- Transportation: ${calc.breakdown?.transportation?.distance_km} km (${calc.breakdown?.transportation?.vehicle_category || 'shuttle'}, ${calc.breakdown?.transportation?.fuel_type || 'diesel'}) -> ${calc.breakdown?.transportation?.emissions_kg_co2e} kg CO2e (${calc.breakdown?.transportation?.percentage}%)
- Waste: ${calc.breakdown?.waste?.total_waste_kg} kg (${calc.breakdown?.waste?.disposal_method}) -> ${calc.breakdown?.waste?.emissions_kg_co2e} kg CO2e (${calc.breakdown?.waste?.percentage}%)

TASK:
Provide exactly 4 practical, prioritized sustainability recommendations based strictly on this campus data.
DO NOT fabricate URLs or fake standards. Only cite real standards from: ${VERIFIED_REFERENCES.join('; ')}.
If a recommendation relies on general engineering judgment without a direct standard, include an assumptions note.
Return a JSON array of 4 objects:
[
  {
    "title": "Clear action title",
    "description": "Technical description",
    "reason": "Data-grounded rationale",
    "expected_benefit": "Estimated carbon reduction & operational note",
    "difficulty": "Low" | "Medium" | "High",
    "priority": "High" | "Medium" | "Low",
    "assumptions": "Explicit boundary/assumption note",
    "references": ["Real verified standard title"]
  }
]
`;

  let recommendations = [];
  let provider = GEMINI_MODEL_NAME;
  let aiNotice = null;

  if (geminiModel) {
    try {
      const response = await withTimeout(
        geminiModel.generateContent({
          contents: [{ role: 'user', parts: [{ text: promptContext }] }],
          systemInstruction: {
            parts: [
              {
                text: 'You are an environmental engineering advisor. Output ONLY valid JSON containing an array of 4 recommendation objects matching the requested schema. Never output markdown ticks or fabricate citations.',
              },
            ],
          },
        })
      );
      const text = response.response.text().replace(/```json\n?|```\n?/g, '').trim();
      recommendations = JSON.parse(text);
      lastAiSuccessTime = new Date().toISOString();
      lastAiError = null;
    } catch (err) {
      lastAiError = err.message;
      console.warn('Gemini recommendation fallback triggered:', err.message);
      provider = 'deterministic-fallback';
      aiNotice = `Gemini unavailable (${err.message}); deterministic engineering baseline supplied.`;
    }
  } else {
    provider = 'deterministic-fallback';
    aiNotice = 'GEMINI_API_KEY not configured; deterministic engineering baseline supplied.';
  }

  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    const highestCat = calc.highest_contributor?.category || 'Electricity';
    const elecKg = Number(calc.breakdown?.electricity?.emissions_kg_co2e || 0);
    const transKg = Number(calc.breakdown?.transportation?.emissions_kg_co2e || 0);
    recommendations = [
      {
        title: `Dynamic Load Setback & Sensor Schedule for ${calc.breakdown?.electricity?.source_description || 'Facilities'}`,
        description: 'Implement automated scheduling and VAV airflow setbacks during unoccupied hours to trim baseload electricity.',
        reason: `${highestCat} accounts for ${calc.highest_contributor?.percentage || 0}% (${calc.highest_contributor?.emissions_kg_co2e || 0} kg CO2e) of audited emissions.`,
        expected_benefit: `If 18% baseload reduction is achieved, reduces roughly ${Math.round(elecKg * 0.18)} kg CO2e per period (unverified estimate pending submeter audit).`,
        difficulty: 'Medium',
        priority: 'High',
        assumptions: 'Assumes non-critical HVAC zones operate 24/7 and can safely accept occupancy setbacks.',
        references: ['ASHRAE Standard 90.1-2022 (Energy Standard for Sites and Buildings)', 'EPA Energy Star Guidelines for Higher Education'],
      },
      {
        title: 'Transit Route Optimization & Phased EV Fleet Transition',
        description: 'Consolidate low-ridership shuttle routes and evaluate battery-electric replacement for high-mileage diesel units.',
        reason: `Fleet transit contributes ${calc.breakdown?.transportation?.percentage || 0}% (${transKg} kg CO2e) of footprint.`,
        expected_benefit: `Potential ~35% reduction (~${Math.round(transKg * 0.35)} kg CO2e) depending on grid carbon intensity.`,
        difficulty: 'High',
        priority: 'High',
        assumptions: 'Assumes sufficient depot charging capacity and route duty-cycle compatibility.',
        references: ['Federal Transit Administration (FTA) Zero-Emission Fleet Playbook'],
      },
      {
        title: 'Dining Hall Organics Aerobic Composting Diversion',
        description: 'Separate pre-consumer kitchen scrap and dining organics into aerobic compost streams rather than landfilling.',
        reason: 'Organic landfill decomposition releases fugitive methane (EPA WARM factor 1.15 kg CO2e/kg).',
        expected_benefit: 'Avoids landfill methane generation and produces soil amendment.',
        difficulty: 'Low',
        priority: 'Medium',
        assumptions: 'Requires contamination sorting at dining stations.',
        references: ['EPA Waste Reduction Model (WARM) v15 Documentation', 'US Composting Council Institutional Organics Guidelines'],
      },
      {
        title: 'Submetering & Energy Management Governance (ISO 50001)',
        description: 'Deploy granular facility submeters and establish monthly anomaly thresholds across academic blocks.',
        reason: 'Continuous meter telemetry prevents silent equipment faults and improves EUI benchmarking.',
        expected_benefit: 'Supports persistent 5–10% behavioral and operational savings over 12 months.',
        difficulty: 'Low',
        priority: 'Medium',
        assumptions: 'Requires facility management staffing to review monthly threshold flags.',
        references: ['ISO 50001 Energy Management Systems', 'DOE Smart Energy Analytics Campaign'],
      },
    ];
  }

  const sanitizedRecs = recommendations.map((r) => ({
    ...r,
    references: validateCitations(r.references),
    calculation_id: calculation_id || null,
    status: 'Planned',
  }));

  const saved = await mySQLService.saveRecommendations(sanitizedRecs, calculation_id || null);

  res.json({
    provider,
    ai_notice: aiNotice,
    recommendations: saved,
    last_analysis_time: lastAiSuccessTime || new Date().toISOString(),
  });
});

// 4. Recommendation & Action Tracker Endpoints
app.patch('/api/recommendations/:id/status', async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['Planned', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be Planned, In Progress, or Completed.' });
    }
    const updated = await mySQLService.updateRecommendationStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: 'Recommendation not found' });
    res.json(updated);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/recommendations', async (req, res) => {
  try {
    const recs = await mySQLService.getRecommendations(req.query.calculation_id);
    res.json(recs);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/actions', async (_req, res) => {
  try {
    const recs = await mySQLService.getRecommendations();
    res.json(recs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/actions/:id/assign', async (req, res) => {
  try {
    const { responsible_department, target_completion_date, status, actual_measured_reduction_kg } = req.body || {};
    const updated = await mySQLService.updateActionDetails(req.params.id, {
      responsible_department,
      target_completion_date,
      status,
      actual_measured_reduction_kg,
    });
    if (!updated) return res.status(404).json({ error: 'Action item not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/action-followup', async (req, res) => {
  try {
    const calcs = await mySQLService.getCalculations();
    const actions = await mySQLService.getRecommendations();
    const completed = actions.filter((a) => a.status === 'Completed');
    const latest = calcs[0];
    const previous = calcs[1];

    if (!latest || !previous) {
      return res.json({
        provider: 'insufficient-history',
        analysis:
          'At least two saved historical calculation audits are required to compare prior vs current emissions. Do not assume an implemented action caused an emission change without longitudinal metered proof.',
      });
    }

    const deltaKg = Math.round((latest.total_kg_co2e - previous.total_kg_co2e) * 10) / 10;
    const summaryText = `Previous Audit (${previous.reporting_period}): ${previous.total_kg_co2e} kg CO2e. Current Audit (${latest.reporting_period}): ${latest.total_kg_co2e} kg CO2e (Change: ${deltaKg > 0 ? '+' : ''}${deltaKg} kg CO2e). Completed Actions Logged: ${completed.map((c) => c.title).join('; ') || 'None yet'}.`;

    let analysis = '';
    let provider = GEMINI_MODEL_NAME;
    if (geminiModel) {
      try {
        const resp = await withTimeout(
          geminiModel.generateContent(
            `Analyze this institutional audit delta honestly: ${summaryText}. IMPORTANT: Do NOT claim that completed actions definitely caused any observed reduction unless directly supported by submeter measurements; discuss confounding factors (weather, occupancy, academic calendar). Provide 3 concise bullet points.`
          )
        );
        analysis = resp.response.text().trim();
        lastAiSuccessTime = new Date().toISOString();
      } catch {
        provider = 'deterministic-fallback';
      }
    } else {
      provider = 'deterministic-fallback';
    }

    if (!analysis) {
      analysis = `• Audit Comparison: Net footprint shifted by **${deltaKg > 0 ? '+' : ''}${deltaKg} kg CO₂e** between ${previous.reporting_period} and ${latest.reporting_period}.\n• Attribution Caution: ${completed.length} action(s) are marked Completed, but causal attribution cannot be confirmed from aggregate audits alone without controlled occupancy and degree-day normalization.\n• Next Step: Record actual metered sub-savings on completed items in the Action Tracker.`;
    }

    res.json({ provider, analysis, delta_kg: deltaKg, completed_count: completed.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Scenarios CRUD & Simulator
app.get('/api/scenarios', async (_req, res) => {
  try {
    const scenarios = await mySQLService.getScenarios();
    res.json(scenarios);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.post('/api/scenarios', async (req, res) => {
  try {
    const payload = { ...req.body };
    // Independently validate and recalculate on backend if adjustments are supplied without skipping math
    if (payload.adjustments && !payload.calculated) {
      const calcs = await mySQLService.getCalculations();
      const base = calcs[0] || { total_kg_co2e: 10000 };
      const sim = runDeterministicScenarioSimulation(base, payload.adjustments, payload.name, payload.estimated_cost_usd);
      payload.calculated = sim;
    }
    const saved = await mySQLService.saveScenario(payload);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save scenario', details: err.message });
  }
});

app.put('/api/scenarios/:id', async (req, res) => {
  try {
    const existing = await mySQLService.getScenario(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Scenario not found' });
    const updated = await mySQLService.saveScenario({ ...existing, ...req.body, id: req.params.id });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update scenario', details: err.message });
  }
});

app.delete('/api/scenarios/:id', async (req, res) => {
  try {
    await mySQLService.deleteScenario(req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

function runDeterministicScenarioSimulation(baseline, adjustments, scenarioName, estimatedCostUsd) {
  const adj = adjustments || {};
  const elecReductionPct = Math.min(100, Math.max(0, Number(adj.electricity_percent || 0)));
  const transReductionPct = Math.min(100, Math.max(0, Number(adj.transport_percent || 0)));
  const foodWastePct = Math.min(100, Math.max(0, Number(adj.food_waste_percent || 0)));
  const plasticWastePct = Math.min(100, Math.max(0, Number(adj.plastic_waste_percent || 0)));
  const paperWastePct = Math.min(100, Math.max(0, Number(adj.paper_waste_percent || 0)));

  const baseTotal = Number(baseline.total_kg_co2e) || 10000;
  const baseElecEmissions = Number(baseline.breakdown?.electricity?.emissions_kg_co2e ?? baseTotal * 0.45);
  const baseTransEmissions = Number(baseline.breakdown?.transportation?.emissions_kg_co2e ?? baseTotal * 0.35);
  const baseWasteEmissions = Number(baseline.breakdown?.waste?.emissions_kg_co2e ?? baseTotal * 0.2);

  const simElecEmissions = Math.max(0, Math.round(baseElecEmissions * (1 - elecReductionPct / 100) * 10) / 10);
  const simTransEmissions = Math.max(0, Math.round(baseTransEmissions * (1 - transReductionPct / 100) * 10) / 10);

  const baseFoodEmissions = Number(baseline.breakdown?.waste?.food_emissions_kg ?? baseWasteEmissions * 0.35);
  const basePlasticEmissions = Number(baseline.breakdown?.waste?.plastic_emissions_kg ?? baseWasteEmissions * 0.15);
  const basePaperEmissions = Number(baseline.breakdown?.waste?.paper_emissions_kg ?? baseWasteEmissions * 0.25);
  const baseGeneralEmissions = Number(baseline.breakdown?.waste?.general_emissions_kg ?? baseWasteEmissions * 0.25);

  const simFoodEmissions = Math.round(baseFoodEmissions * (1 - foodWastePct / 100) * 10) / 10;
  const simPlasticEmissions = Math.round(basePlasticEmissions * (1 - plasticWastePct / 100) * 10) / 10;
  const simPaperEmissions = Math.round(basePaperEmissions * (1 - paperWastePct / 100) * 10) / 10;
  const simWasteEmissions = Math.max(
    0,
    Math.round((simFoodEmissions + simPlasticEmissions + simPaperEmissions + baseGeneralEmissions) * 10) / 10
  );

  const simTotalEmissions = Math.round((simElecEmissions + simTransEmissions + simWasteEmissions) * 10) / 10;
  const carbonSavedKg = Math.max(0, Math.round((baseTotal - simTotalEmissions) * 10) / 10);
  const reductionPct = baseTotal > 0 ? Math.round((carbonSavedKg / baseTotal) * 1000) / 10 : 0;

  return {
    is_hypothetical_simulation: true,
    scenario_name: scenarioName || 'Custom Simulation',
    baseline_emissions_kg: baseTotal,
    simulated_emissions_kg: simTotalEmissions,
    carbon_saved_kg: carbonSavedKg,
    reduction_percentage: reductionPct,
    estimated_cost_usd: estimatedCostUsd ? Number(estimatedCostUsd) : undefined,
    cost_per_kg_co2_saved:
      carbonSavedKg > 0 && estimatedCostUsd ? Math.round((Number(estimatedCostUsd) / carbonSavedKg) * 100) / 100 : null,
    breakdown: {
      electricity: {
        baseline_kg: baseElecEmissions,
        simulated_kg: simElecEmissions,
        saved_kg: Math.round((baseElecEmissions - simElecEmissions) * 10) / 10,
        reduction_percent: elecReductionPct,
      },
      transportation: {
        baseline_kg: baseTransEmissions,
        simulated_kg: simTransEmissions,
        saved_kg: Math.round((baseTransEmissions - simTransEmissions) * 10) / 10,
        reduction_percent: transReductionPct,
      },
      waste: {
        baseline_kg: baseWasteEmissions,
        simulated_kg: simWasteEmissions,
        saved_kg: Math.round((baseWasteEmissions - simWasteEmissions) * 10) / 10,
        food_saved_kg: Math.round((baseFoodEmissions - simFoodEmissions) * 10) / 10,
        plastic_saved_kg: Math.round((basePlasticEmissions - simPlasticEmissions) * 10) / 10,
        paper_saved_kg: Math.round((basePaperEmissions - simPaperEmissions) * 10) / 10,
      },
    },
  };
}

app.post('/api/simulate/scenario', async (req, res) => {
  try {
    const { baseline_data, adjustments, scenario_name, estimated_cost_usd } = req.body || {};

    let baseline = baseline_data;
    if (!baseline) {
      const calcs = await mySQLService.getCalculations();
      if (calcs.length > 0) baseline = calcs[0];
    }

    if (!baseline) {
      return res.status(400).json({ error: 'Baseline data is required for scenario simulation' });
    }

    const result = runDeterministicScenarioSimulation(baseline, adjustments, scenario_name, estimated_cost_usd);
    res.json(result);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

// 6. Gemini AI Scenario Analyzer
app.post('/api/ai/analyze-scenarios', async (req, res) => {
  try {
    const { baseline, scenarios } = req.body || {};

    const activeScenarios = scenarios && scenarios.length > 0 ? scenarios : await mySQLService.getScenarios();
    const calcs = await mySQLService.getCalculations();
    const activeBaseline = baseline || calcs[0];

  if (!activeBaseline || activeScenarios.length === 0) {
    return res.status(400).json({ error: 'Baseline calculation and at least one scenario are required.' });
  }

  const scenarioSummaryText = activeScenarios
    .map(
      (s, idx) => `
Scenario ${idx + 1}: "${s.name}"
- Simulated Emissions: ${s.calculated?.simulated_emissions_kg ?? 'N/A'} kg CO2e
- Carbon Saved: ${s.calculated?.carbon_saved_kg ?? 'N/A'} kg CO2e (-${s.calculated?.reduction_percentage ?? 0}%)
- Estimated Cost: ${s.estimated_cost_usd ? `$${s.estimated_cost_usd}` : 'Not provided'}
- Payback: ${s.payback_years ? `${s.payback_years} yrs` : 'Not provided'}
- Adjustments: ${JSON.stringify(s.adjustments)}`
    )
    .join('\n');

  const prompt = `
BASELINE CAMPUS EMISSIONS: ${activeBaseline.total_kg_co2e} kg CO2e (${activeBaseline.total_tonnes_co2e} tonnes)

EVALUATED SCENARIOS (From Deterministic Backend Calculator):
${scenarioSummaryText}

TASK:
Analyze these exact calculated scenarios objectively. Answer:
1. Which scenario produces the greatest emission reduction?
2. Which strategy should be implemented first based on feasibility?
3. Which offers the best environmental benefit relative to cost (only where cost was provided)?
4. Which interventions can be combined?
5. What are the trade-offs and operational risks?
6. How can the college reach its reduction target?
7. What phased implementation roadmap should be followed?

Do NOT invent financial figures or emission numbers not shown above. Use Markdown headings.`;

  let analysis = '';
  let provider = GEMINI_MODEL_NAME;

  if (geminiModel) {
    try {
      const response = await withTimeout(
        geminiModel.generateContent({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          systemInstruction: {
            parts: [
              {
                text: 'You are a senior institutional sustainability director. Cite only exact provided numbers; never invent financial or carbon data.',
              },
            ],
          },
        })
      );
      analysis = response.response.text();
      lastAiSuccessTime = new Date().toISOString();
      lastAiError = null;
    } catch (err) {
      lastAiError = err.message;
      provider = 'deterministic-fallback';
    }
  } else {
    provider = 'deterministic-fallback';
  }

  if (!analysis) {
    const sorted = [...activeScenarios].sort(
      (a, b) => (b.calculated?.reduction_percentage || 0) - (a.calculated?.reduction_percentage || 0)
    );
    const best = sorted[0];
    const withCost = activeScenarios.filter((s) => Number(s.estimated_cost_usd) > 0);
    const cheapest = [...withCost].sort((a, b) => (a.estimated_cost_usd || Infinity) - (b.estimated_cost_usd || Infinity))[0];

    analysis = `### 1. Greatest Emission Reduction\n**${best?.name || 'Top Scenario'}** achieves the highest abatement at **-${best?.calculated?.reduction_percentage || 0}% (-${best?.calculated?.carbon_saved_kg?.toLocaleString() || 0} kg CO₂e)**.\n\n### 2. Cost-Effectiveness & Priority\n${
      cheapest
        ? `**${cheapest.name}** carries the lowest disclosed capital outlay (**$${cheapest.estimated_cost_usd.toLocaleString()}**), making it practical for near-term Phase 1 rollout.`
        : 'Capital cost inputs were not supplied for all scenarios; prioritize low-disruption operational measures first.'
    }\n\n### 3. Trade-Offs & Phased Roadmap\nCombine operational efficiency retrofits with waste diversion in Quarters 1–2 while preparing electrical infrastructure for fleet transition in Quarters 3–4.`;
  }

  res.json({
    analysis,
    provider,
    last_analysis_time: lastAiSuccessTime || new Date().toISOString(),
  });
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

// 7. Honest AI Health & Connectivity Status
app.get('/api/ai/status', async (_req, res) => {
  let isConnected = false;
  let latencyMs = 0;
  let statusError = lastAiError;
  const startTime = Date.now();

  if (geminiModel) {
    try {
      const testPing = await withTimeout(geminiModel.generateContent('ping'), 8000);
      if (testPing && testPing.response) {
        isConnected = true;
        latencyMs = Date.now() - startTime;
        lastAiSuccessTime = new Date().toISOString();
        lastAiError = null;
        statusError = null;
      }
    } catch (e) {
      isConnected = false;
      statusError = e.message;
      lastAiError = e.message;
    }
  } else {
    statusError = 'GEMINI_API_KEY missing or model uninitialized';
  }

  res.json({
    connected: isConnected,
    configured: Boolean(GEMINI_API_KEY),
    model: GEMINI_MODEL_NAME,
    latency_ms: latencyMs,
    last_analysis_time: lastAiSuccessTime,
    error: statusError,
    approved_tools: APPROVED_TOOLS,
  });
});

// ── Campus Buildings Management & Fair Rankings ─────────────────
app.get('/api/buildings', async (_req, res) => {
  try {
    const buildings = await mySQLService.getBuildings();
    res.json(buildings);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/buildings/rankings', async (_req, res) => {
  try {
    const buildings = await mySQLService.getBuildings();
    const ranked = buildings.map((b) => {
      const elec = b.latest_electricity !== null && b.latest_electricity !== undefined ? Number(b.latest_electricity) : 0;
      const area = Number(b.area_sqft || 0);
      const occ = Number(b.occupants || 0);
      const hasTelemetry = b.latest_electricity !== null && b.latest_electricity !== undefined;
      const eui = area > 0 && hasTelemetry ? Math.round((elec / area) * 100) / 100 : 0;
      const emissionsKg = hasTelemetry ? Math.round(elec * 0.417 * 10) / 10 : 0;
      const emissionsPerOccupantKg = occ > 0 && hasTelemetry ? Math.round((emissionsKg / occ) * 10) / 10 : 0;

      return {
        id: b.id,
        name: b.name,
        type: b.type,
        floors: Number(b.floors || 3),
        area_sqft: area,
        occupants: occ,
        latest_electricity_kwh: elec,
        emissions_kg_co2e: emissionsKg,
        eui_kwh_per_sqft: eui,
        emissions_per_occupant_kg: emissionsPerOccupantKg,
        sustainability_score: Number(b.sustainability_score ?? 0),
        solar_panels: Number(b.solar_panels || 0),
        has_telemetry: hasTelemetry,
      };
    });

    ranked.sort((a, b) => b.sustainability_score - a.sustainability_score);
    res.json(ranked);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/buildings/:id', async (req, res) => {
  try {
    const b = await mySQLService.getBuilding(req.params.id);
    if (!b) return res.status(404).json({ error: 'Building not found' });
    res.json(b);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.post('/api/buildings', async (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Building name is required' });
  try {
    const created = await mySQLService.createBuilding(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/buildings/:id', async (req, res) => {
  try {
    const updated = await mySQLService.updateBuilding(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Building not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/buildings/:id', async (req, res) => {
  try {
    const result = await mySQLService.deleteBuilding(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sustainability Targets, Anomalies & Scores ──────────────────
app.get('/api/targets', async (_req, res) => {
  try {
    const targets = await mySQLService.getTargets();
    res.json(targets);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.post('/api/targets', async (req, res) => {
  if (!req.body?.target_description) {
    return res.status(400).json({ error: 'target_description is required' });
  }
  try {
    const created = await mySQLService.createTarget(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/targets/:id', async (req, res) => {
  try {
    const { current_progress_percentage, status } = req.body || {};
    const updated = await mySQLService.updateTargetProgress(req.params.id, current_progress_percentage, status);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/alerts', async (_req, res) => {
  try {
    const alerts = await mySQLService.getAlerts();
    res.json(alerts);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/analytics/anomalies', async (_req, res) => {
  try {
    const alerts = await mySQLService.getAlerts();
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Executive Campus Intelligence Briefing (Gemini AI) ──────────
app.get('/api/ai/briefing', async (_req, res) => {
  try {
    const calcs = await mySQLService.getCalculations();
    const latestCalc = calcs[0] || null;
    const alerts = await mySQLService.getAlerts();
    const targets = await mySQLService.getTargets();
    const buildings = await mySQLService.getBuildings();

    const totalKg = latestCalc ? latestCalc.total_kg_co2e : 0;
    const totalTonnes = latestCalc ? latestCalc.total_tonnes_co2e : 0;
    const highest = latestCalc?.highest_contributor || { category: 'Electricity', percentage: 0 };
    const alertCount = alerts.filter((a) => !a.resolved_at).length;
    const topTarget = targets[0] || { target_description: 'No institutional target configured', current_progress_percentage: 0 };

    let briefingText = '';
    let provider = GEMINI_MODEL_NAME;

    if (geminiModel && latestCalc) {
      try {
        const prompt = `Campus Audited Data:
- Period: ${latestCalc.reporting_period}
- Net Footprint: ${totalKg} kg CO2e (${totalTonnes} metric tonnes)
- Primary Driver: ${highest.category} (${highest.percentage}%)
- Active Facility Anomalies: ${alertCount}
- Climate Target: ${topTarget.target_description} (${topTarget.current_progress_percentage}% achieved)
- Monitored Facilities: ${buildings.length}

Provide a concise 3-bullet executive briefing citing ONLY these figures.`;

        const response = await withTimeout(geminiModel.generateContent(prompt));
        briefingText = response.response.text().trim();
        lastAiSuccessTime = new Date().toISOString();
      } catch {
        provider = 'deterministic-fallback';
      }
    } else {
      provider = 'deterministic-fallback';
    }

    if (!briefingText) {
      briefingText = `• Audited emissions for **${latestCalc?.reporting_period || 'latest period'}** stand at **${totalKg.toLocaleString()} kg CO₂e (${totalTonnes} tonnes)**, with **${highest.category}** representing **${highest.percentage}%**.\n• Facility monitoring across **${buildings.length} buildings** currently flags **${alertCount} active statistical anomaly alerts**.\n• Climate milestone (**${topTarget.target_description}**) is at **${topTarget.current_progress_percentage}% completion**.`;
    }

    res.json({
      briefing: briefingText,
      provider,
      generated_at: new Date().toISOString(),
      metadata: {
        total_kg_co2e: totalKg,
        highest_contributor: highest,
        active_alerts: alertCount,
        progress: topTarget.current_progress_percentage,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/scores', async (_req, res) => {
  try {
    const scores = await mySQLService.getScores();
    res.json(scores);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/analytics/dashboard', async (_req, res) => {
  try {
    const analytics = await mySQLService.getDashboardAnalytics();
    res.json(analytics);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/campus/summary', async (_req, res) => {
  try {
    const summary = await mySQLService.getCampusSummary();
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/simulate', async (req, res) => {
  try {
    const { building_id, changes } = req.body || {};
    const latestReading = await mySQLService.getBuildingLatestReading(building_id);
    if (!latestReading) return res.status(404).json({ error: 'No telemetry reading found for building' });

    const currentElec = Number(latestReading.electricity_kwh || 0);
    const reduction = Math.min(100, Math.max(0, Number(changes?.electricity_reduction || 0)));
    const simulatedElec = currentElec * (1 - reduction / 100);

    const currentKg = Math.round(currentElec * 0.417 * 10) / 10;
    const simulatedKg = Math.round(simulatedElec * 0.417 * 10) / 10;
    const savings = Math.round((currentKg - simulatedKg) * 10) / 10;

    res.json({
      is_simulation: true,
      current: { data: { electricity_kwh: currentElec }, emissions: { total_emissions_kg_co2: currentKg } },
      simulated: { data: { electricity_kwh: simulatedElec }, emissions: { total_emissions_kg_co2: simulatedKg } },
      savings_kg_co2: savings,
      savings_percent: reduction,
      month: latestReading.month,
    });
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

app.get('/api/emission-factors', async (_req, res) => {
  try {
    const factors = await mySQLService.getEmissionFactors();
    res.json(factors);
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

// ── Approved Gemini Tool Runners (Strict Allow-List) ─────────────
export const APPROVED_TOOL_RUNNERS = {
  calculate_electricity_emissions: async (args = {}) => {
    const kwh = Math.max(0, Number(args.consumption_kwh) || 0);
    const region = REGIONAL_EMISSION_FACTORS[args.region_code] ? args.region_code : 'US_EGRID';
    return calculateElectricityDeterministic(kwh, region, args.building_name || 'Specified Facility');
  },
  calculate_transport_emissions: async (args = {}) => {
    return calculateTransportDeterministic({
      distance_km: Math.max(0, Number(args.distance_km) || 0),
      fuel_liters: Math.max(0, Number(args.fuel_liters) || 0),
      vehicle_category: args.vehicle_category || 'campus_shuttle',
      fuel_type: args.fuel_type || 'diesel',
    });
  },
  calculate_waste_emissions: async (args = {}) => {
    return calculateWasteDeterministic({
      food_waste_kg: Math.max(0, Number(args.food_waste_kg) || 0),
      plastic_waste_kg: Math.max(0, Number(args.plastic_waste_kg) || 0),
      paper_waste_kg: Math.max(0, Number(args.paper_waste_kg) || 0),
      general_waste_kg: Math.max(0, Number(args.general_waste_kg) || 0),
      disposal_method: args.disposal_method || 'landfill',
    });
  },
  calculate_total_emissions: async () => {
    const calcs = await mySQLService.getCalculations();
    const latest = calcs[0];
    return {
      total_kg_co2e: latest ? latest.total_kg_co2e : 0,
      total_tonnes_co2e: latest ? latest.total_tonnes_co2e : 0,
      gross_emissions_kg: latest?.gross_emissions_kg ?? 0,
      avoided_emissions_kg: latest?.avoided_emissions_kg ?? 0,
      reporting_period: latest?.reporting_period || 'N/A',
    };
  },
  get_emission_breakdown: async () => {
    const calcs = await mySQLService.getCalculations();
    const latest = calcs[0];
    return latest?.breakdown || { message: 'No calculation records stored yet' };
  },
  compare_building_emissions: async () => {
    const buildings = await mySQLService.getBuildings();
    return buildings.map((b) => ({
      id: b.id,
      name: b.name,
      type: b.type,
      area_sqft: b.area_sqft,
      sustainability_score: b.sustainability_score,
      latest_electricity_kwh: b.latest_electricity,
    }));
  },
  analyze_emission_trends: async () => {
    const calcs = await mySQLService.getCalculations();
    return calcs.slice(0, 6).map((c) => ({
      reporting_period: c.reporting_period,
      total_emissions_kg: c.total_kg_co2e,
      gross_emissions_kg: c.gross_emissions_kg,
    }));
  },
  simulate_emission_reduction: async (args = {}) => {
    const pct = Math.min(100, Math.max(0, Number(args.percentage) || 20));
    const calcs = await mySQLService.getCalculations();
    const base = calcs[0]?.total_kg_co2e || 10000;
    const savings = Math.round(base * (pct / 100) * 10) / 10;
    return {
      is_simulation: true,
      baseline_kg: base,
      simulated_kg: Math.round((base - savings) * 10) / 10,
      carbon_savings_kg: savings,
      reduction_percentage: pct,
    };
  },
  get_sustainability_metrics: async () => {
    const targets = await mySQLService.getTargets();
    const alerts = await mySQLService.getAlerts();
    return { targets, active_alerts: alerts.length, alerts };
  },
};

const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: 'calculate_electricity_emissions',
    description: 'Deterministically compute Scope 2 CO2e emissions for a given electricity draw in kWh.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        consumption_kwh: { type: SchemaType.NUMBER, description: 'Electricity consumed in kWh' },
        region_code: { type: SchemaType.STRING, description: 'US_EGRID, UK_DEFRA, EU_AVERAGE, INDIA_CEA, or GLOBAL_DEFAULT' },
      },
      required: ['consumption_kwh'],
    },
  },
  {
    name: 'calculate_transport_emissions',
    description: 'Deterministically compute Scope 1 emissions from campus vehicle distance or fuel consumption.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        distance_km: { type: SchemaType.NUMBER },
        fuel_liters: { type: SchemaType.NUMBER },
        vehicle_category: { type: SchemaType.STRING },
        fuel_type: { type: SchemaType.STRING },
      },
    },
  },
  {
    name: 'calculate_waste_emissions',
    description: 'Deterministically compute Scope 3 solid waste emissions and avoided recycling credits.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        food_waste_kg: { type: SchemaType.NUMBER },
        plastic_waste_kg: { type: SchemaType.NUMBER },
        paper_waste_kg: { type: SchemaType.NUMBER },
        general_waste_kg: { type: SchemaType.NUMBER },
        disposal_method: { type: SchemaType.STRING },
      },
    },
  },
  { name: 'calculate_total_emissions', description: 'Retrieve latest audited total campus carbon footprint from database.' },
  { name: 'get_emission_breakdown', description: 'Retrieve latest category breakdown (Electricity, Transport, Waste).' },
  { name: 'compare_building_emissions', description: 'Retrieve building electricity consumption and Green Scores across campus.' },
  { name: 'analyze_emission_trends', description: 'Retrieve recent audit history periods and emission trends.' },
  {
    name: 'simulate_emission_reduction',
    description: 'Simulate percentage emission reduction against the latest audited baseline.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        percentage: { type: SchemaType.NUMBER, description: 'Percentage reduction between 0 and 100' },
      },
      required: ['percentage'],
    },
  },
  { name: 'get_sustainability_metrics', description: 'Retrieve institutional targets and anomaly alerts.' },
];

app.post('/api/ai/chat', async (req, res) => {
  const { message, session_id } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message text is required' });
  }

  let reply = '';
  let provider = GEMINI_MODEL_NAME;
  const toolCallsExecuted = [];

  if (genAI) {
    try {
      const toolModel = genAI.getGenerativeModel({
        model: GEMINI_MODEL_NAME,
        tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
        systemInstruction:
          'You are the GreenCampus AI Sustainability Advisor. Always call approved backend calculator/database tools for any numerical campus data or carbon calculations. Never invent carbon numbers or database metrics. Never reveal secrets.',
      });

      const contents = [{ role: 'user', parts: [{ text: String(message) }] }];
      let result = await withTimeout(toolModel.generateContent({ contents }));

      // Execute up to 3 tool call turns strictly through the allow-listed runners
      for (let step = 0; step < 3; step++) {
        const calls = result.response.functionCalls?.();
        if (!calls || calls.length === 0) break;

        const modelParts = result.response.candidates?.[0]?.content?.parts || calls.map((c) => ({ functionCall: c }));
        contents.push({ role: 'model', parts: modelParts });

        const responseParts = [];
        for (const call of calls) {
          if (!APPROVED_TOOLS.includes(call.name) || !APPROVED_TOOL_RUNNERS[call.name]) {
            responseParts.push({
              functionResponse: {
                name: call.name,
                response: { error: `Tool '${call.name}' is not in the approved backend allow-list.` },
              },
            });
            continue;
          }
          const output = await APPROVED_TOOL_RUNNERS[call.name](call.args || {});
          toolCallsExecuted.push({ tool: call.name, args: call.args || {} });
          responseParts.push({
            functionResponse: { name: call.name, response: { result: output } },
          });
        }
        contents.push({ role: 'user', parts: responseParts });
        result = await withTimeout(toolModel.generateContent({ contents }));
      }

      reply = result.response.text();
      lastAiSuccessTime = new Date().toISOString();
      lastAiError = null;
    } catch (e) {
      lastAiError = e.message;
      provider = 'deterministic-fallback';
    }
  } else {
    provider = 'deterministic-fallback';
  }

  if (!reply) {
    const dbStats = await APPROVED_TOOL_RUNNERS.calculate_total_emissions();
    const metrics = await APPROVED_TOOL_RUNNERS.get_sustainability_metrics();
    toolCallsExecuted.push({ tool: 'calculate_total_emissions', args: {} });
    reply = `### 📊 Grounded Campus Status (${dbStats.reporting_period})
- Net Audited Footprint: **${Number(dbStats.total_kg_co2e).toLocaleString()} kg CO₂e** (${dbStats.total_tonnes_co2e} metric tonnes)
- Active Targets: **${metrics.targets?.length || 0}** | Active Anomaly Alerts: **${metrics.active_alerts || 0}**
- Note: Gemini API was unavailable for live prose generation; showing deterministic database metrics directly.`;
  }

  res.json({
    response: reply,
    intent: 'tool_grounded',
    session_id: session_id || 'default',
    provider,
    tool_calls_executed: toolCallsExecuted,
  });
});

app.get('/api/ai/suggestions', (_req, res) => {
  res.json([
    'What is the total carbon footprint of our campus this month?',
    'Which building has the highest energy consumption?',
    'Compare the sustainability scores of all buildings',
    'What would happen if we reduced emissions by 20%?',
    'Calculate electricity emissions for 15,000 kWh in US_EGRID vs INDIA_CEA',
  ]);
});

app.get('/api/ai/recommendations/:buildingId', async (_req, res) => {
  try {
    const recs = await mySQLService.getRecommendations();
    res.json({ recommendations: recs.slice(0, 4) });
  } catch (err) {
    res.status(err.code === 'STORAGE_UNAVAILABLE' ? 503 : 500).json({ error: err.message });
  }
});

// ── Global Safe Error Handler ───────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled backend error:', err.message);
  res.status(500).json({ error: 'Internal server error processing request' });
});

const PORT = process.env.PORT || 3001;
await initialDbHealthPromise;
const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`GreenCampus API running on http://127.0.0.1:${PORT} [Storage: ${mySQLService.getStorageMode()}]`);
});

async function shutdown() {
  await closePool();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export { app, server };
