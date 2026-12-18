import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve mysql2/promise from server/node_modules (or local node_modules if present)
let mysql;
try {
  const serverRequire = createRequire(path.join(__dirname, '..', 'server', 'package.json'));
  mysql = serverRequire('mysql2/promise');
} catch {
  const localRequire = createRequire(import.meta.url);
  mysql = localRequire('mysql2/promise');
}

// Load .env from server directory if present
try {
  const envPath = path.join(__dirname, '..', 'server', '.env');
  if (fs.existsSync(envPath) && process.loadEnvFile) {
    process.loadEnvFile(envPath);
  }
} catch (e) {
  // Silent fallback
}

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
};

async function migrate() {
  console.log('Connecting to MySQL at', `${config.host}:${config.port}`, 'as', config.user, '...');
  let connection;
  try {
    connection = await mysql.createConnection(config);
    console.log('Connected to MySQL successfully.');

    // 1. Create database
    console.log('Ensuring database greencampus_db exists...');
    await connection.query(`CREATE DATABASE IF NOT EXISTS greencampus_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await connection.query(`USE greencampus_db;`);

    // 2. Execute schema.sql
    console.log('Executing schema.sql DDL statements...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await connection.query(schemaSql);
    console.log('Schema created successfully.');

    // 3. Execute seed.sql only if baseline tables are empty (or --reseed is passed)
    const forceReseed = process.argv.includes('--reseed');
    const [bldgRows] = await connection.query(`SELECT COUNT(*) AS cnt FROM campus_buildings;`);
    const existingBuildings = Number(bldgRows[0]?.cnt || 0);
    if (existingBuildings === 0 || forceReseed) {
      console.log('Executing seed.sql demonstration data...');
      const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
      await connection.query(seedSql);
      console.log('Seed data inserted successfully.');
    } else {
      console.log(`Skipping seed.sql (${existingBuildings} campus_buildings already present; pass --reseed to refresh defaults).`);
    }

    // 4. Verify tables
    const [tables] = await connection.query(`SHOW TABLES;`);
    console.log(`\nVerification: ${tables.length} tables found in greencampus_db:`);
    tables.forEach((t) => console.log('  -', Object.values(t)[0]));

    console.log('\nMigration complete! GreenCampus MySQL 8.0 database is ready.');
  } catch (err) {
    console.error('Migration failed:', err?.message || err?.code || String(err));
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

migrate();
