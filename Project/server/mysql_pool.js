import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env automatically if present (never overwrite existing env values)
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath) && process.loadEnvFile) {
    process.loadEnvFile(envPath);
  }
} catch {
  // Silent fallback when .env is absent
}

export const EXPECTED_TABLES = [
  'users',
  'campus_buildings',
  'emission_factors',
  'campus_activities',
  'calculation_history',
  'calculation_details',
  'ai_recommendations',
  'recommendation_sources',
  'scenarios',
  'scenario_results',
  'sustainability_targets',
  'anomaly_alerts',
  'sustainability_scores',
];

// ── Centralized MySQL 8.0 Connection Pool ────────────────────────
export const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'greencampus_db',
  waitForConnections: process.env.DB_WAIT_FOR_CONNECTIONS !== 'false',
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  dateStrings: true,
};

export const allowJsonFallback = process.env.ALLOW_JSON_FALLBACK === 'true';

let pool = null;
let lastKnownStatus = {
  status: 'disconnected',
  connected: false,
  storage_mode: allowJsonFallback ? 'json_fallback_active' : 'storage_unavailable',
  testedAt: null,
  error: null,
  latency_ms: 0,
  latencyMs: 0,
};

export function getPool() {
  if (!pool) {
    try {
      pool = mysql.createPool(poolConfig);
    } catch (err) {
      console.warn('MySQL pool initialization note:', err.message);
    }
  }
  return pool;
}

/**
 * Safely closes the connection pool on server shutdown
 */
export async function closePool() {
  if (pool) {
    try {
      await pool.end();
      pool = null;
    } catch (err) {
      console.warn('MySQL pool close notice:', err.message);
    }
  }
}

/**
 * Genuine health check verifying communication, database identity, and expected tables
 */
export async function testConnection() {
  const currentPool = getPool();
  if (!currentPool) {
    lastKnownStatus = {
      status: 'disconnected',
      connected: false,
      storage_mode: allowJsonFallback ? 'json_fallback_active' : 'storage_unavailable',
      testedAt: new Date().toISOString(),
      database: 'MySQL 8.0 (Disconnected)',
      database_name: poolConfig.database,
      host: `${poolConfig.host}:${poolConfig.port}`,
      error: 'MySQL connection pool could not be instantiated',
      latency_ms: 0,
      latencyMs: 0,
      tables_count: 0,
      tablesCount: 0,
      missing_tables: EXPECTED_TABLES,
    };
    return lastKnownStatus;
  }

  const start = Date.now();
  let conn;
  try {
    conn = await currentPool.getConnection();
    const [rows] = await conn.query('SELECT 1 AS alive, DATABASE() AS active_db, VERSION() AS version;');
    const latency = Date.now() - start;

    let tableNames = [];
    try {
      const [tables] = await conn.query('SHOW TABLES;');
      tableNames = tables.map((row) => Object.values(row)[0]);
    } catch {
      tableNames = [];
    }

    const missingTables = EXPECTED_TABLES.filter((t) => !tableNames.includes(t));

    lastKnownStatus = {
      status: missingTables.length === 0 ? 'healthy' : 'unhealthy',
      connected: true,
      storage_mode: 'mysql_connected',
      testedAt: new Date().toISOString(),
      latency_ms: latency,
      latencyMs: latency,
      version: rows[0]?.version || 'MySQL 8.0',
      database: 'MySQL 8.0',
      database_name: rows[0]?.active_db || poolConfig.database,
      host: `${poolConfig.host}:${poolConfig.port}`,
      tables_count: tableNames.length,
      tablesCount: tableNames.length,
      expected_tables_count: EXPECTED_TABLES.length,
      tables: tableNames,
      missing_tables: missingTables,
      error: missingTables.length > 0 ? `Missing tables: ${missingTables.join(', ')}` : null,
    };
    return lastKnownStatus;
  } catch (err) {
    const latency = Date.now() - start;
    lastKnownStatus = {
      status: 'disconnected',
      connected: false,
      storage_mode: allowJsonFallback ? 'json_fallback_active' : 'storage_unavailable',
      testedAt: new Date().toISOString(),
      latency_ms: latency,
      latencyMs: latency,
      database: 'MySQL 8.0 (Disconnected)',
      database_name: poolConfig.database,
      host: `${poolConfig.host}:${poolConfig.port}`,
      tables_count: 0,
      tablesCount: 0,
      missing_tables: EXPECTED_TABLES,
      error: err.message || 'Database connection failed',
      errorCode: err.code || 'DB_CONN_ERROR',
    };
    return lastKnownStatus;
  } finally {
    if (conn) conn.release();
  }
}

/**
 * Reusable transaction runner guaranteeing release and rollback on failure
 */
export async function withTransaction(callback) {
  const currentPool = getPool();
  if (!currentPool) throw new Error('MySQL connection pool unavailable');

  const connection = await currentPool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    try {
      await connection.rollback();
    } catch (rbErr) {
      console.error('Transaction rollback error:', rbErr.message);
    }
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Execute a parameterized SQL query using connection pool
 */
export async function query(sql, params = []) {
  const currentPool = getPool();
  if (!currentPool) throw new Error('MySQL connection pool unavailable');
  const [rows] = await currentPool.query(sql, params);
  return rows;
}
