# GreenCampus MySQL 8.0 Database Setup & Administration Guide

This directory contains the database definition language (DDL), demonstration seed data, and migration automation for the **GreenCampus** platform running on MySQL 8.0.

---

## 🗄️ Database Architecture

The database is normalized to 3NF and structured across 13 core tables:

| Table | Description | Key Relationships |
|---|---|---|
| `users` | Administrative and staff user accounts with bcrypt password hashes | Role-based authorization |
| `campus_buildings` | Campus facilities, structural specs, square footage, solar capacity | Primary facility registry |
| `emission_factors` | Versioned EPA eGRID, EPA WARM, and FTA emission coefficients | Immutable source reference |
| `campus_activities` | Raw activity streams for electricity, fleet transportation, and waste | Foreign Key to `campus_buildings` |
| `calculation_history` | Audit-grade carbon calculation headers | Foreign Key to `users` |
| `calculation_details` | Mathematical calculation proof lines with locked historical factors | Foreign Keys to `calculation_history`, `campus_activities`, `emission_factors` |
| `ai_recommendations` | Gemini-generated sustainability recommendations | Foreign Key to `calculation_history` |
| `recommendation_sources` | Verified scientific references (ASHRAE 90.1, Labs21, EPA, ISO 50001) | Foreign Key to `ai_recommendations` |
| `scenarios` | Hypothetical What-If simulation definitions | Foreign Key to `calculation_history`, `users` |
| `scenario_results` | Recalculated carbon savings and percentage improvements | Foreign Key to `scenarios` |
| `sustainability_targets` | Institutional decarbonization goals and deadline tracking | Campus Climate Action Plan milestones |
| `anomaly_alerts` | Automated consumption spike alerts | Foreign Key to `campus_buildings` |
| `sustainability_scores` | Building-level Green Scores and component metrics | Foreign Key to `campus_buildings` |

---

## ⚙️ Environment Configuration

Database connection settings are loaded from `.env` in `green-campus/server/.env`:

```ini
# MySQL 8.0 Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=greencampus_db

# Connection Pool Options (Optional defaults)
DB_CONNECTION_LIMIT=10
DB_WAIT_FOR_CONNECTIONS=true
DB_QUEUE_LIMIT=0

# Server & AI Configuration
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here
```

A template file is available at `green-campus/server/.env.example`.

---

## 🚀 Setup & Installation (Windows PowerShell)

### Step 1: Create the Database & Import Schema

Open PowerShell and execute:

```powershell
# Set your MySQL root password (replace 'YourPassword' with your actual root password)
$env:MYSQL_PWD = "YourPassword"

# Path to MySQL 8.0 binary
$mysqlExe = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"

# 1. Create database and tables
& $mysqlExe -u root < "c:\Users\sriram\OneDrive\Desktop\GEN AI PROJ\green-campus\database\schema.sql"

# 2. Insert initial demonstration and reference data
& $mysqlExe -u root < "c:\Users\sriram\OneDrive\Desktop\GEN AI PROJ\green-campus\database\seed.sql"
```

### Step 2: Automated Node.js Migration (Alternative)

You can also run the built-in automated migration script which reads your `.env` credentials, creates the database, creates tables, and seeds initial data in one step:

```powershell
cd "c:\Users\sriram\OneDrive\Desktop\GEN AI PROJ\green-campus\server"
node ../database/migrate.js
```

---

## 🩺 Verifying Database Health

Once the backend is running, verify the connection pool status via the health check endpoint:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:3001/api/health/database" -Method GET | ConvertTo-Json -Depth 3
```

**Expected Healthy Response:**
```json
{
  "status": "healthy",
  "database": "MySQL 8.0",
  "database_name": "greencampus_db",
  "pool": {
    "total_connections": 10,
    "idle_connections": 10,
    "active_connections": 0
  },
  "tables_count": 13,
  "tables": [
    "users",
    "campus_buildings",
    "emission_factors",
    "campus_activities",
    "calculation_history",
    "calculation_details",
    "ai_recommendations",
    "recommendation_sources",
    "scenarios",
    "scenario_results",
    "sustainability_targets",
    "anomaly_alerts",
    "sustainability_scores"
  ],
  "latency_ms": 3
}
```

---

## 🔧 Troubleshooting Common Errors

### 1. `ERROR 1045 (28000): Access denied for user 'root'@'localhost'`
- Check your password in `server/.env`.
- If you forgot your MySQL root password, reset it by running `mysqld --skip-grant-tables` in an elevated command prompt.

### 2. `ER_NOT_SUPPORTED_AUTH_MODE`
- MySQL 8.0 uses `caching_sha2_password` by default. The `mysql2` driver fully supports this authentication plugin out-of-the-box.
- If using an older client, update the user:
  ```sql
  ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY 'YourPassword';
  FLUSH PRIVILEGES;
  ```

### 3. `ECONNREFUSED 127.0.0.1:3306`
- Ensure the MySQL Windows service is running:
  ```powershell
  Start-Service -Name MySQL80
  ```
