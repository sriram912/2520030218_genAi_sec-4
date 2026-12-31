# GreenCampus Local MySQL 8.0 Database Setup Guide

**Database Engine:** MySQL 8.0 (Local Windows Installation)  
**Database Name:** `greencampus_db`  
**Schema File:** [`database/schema.sql`](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/database/schema.sql)  
**Seed File:** [`database/seed.sql`](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/database/seed.sql)  
**Migration Script:** [`database/migrate.js`](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/database/migrate.js)

---

## 1. Environment Configuration (`server/.env`)

Copy `server/.env.example` to `server/.env` (never commit `.env` or share credentials) and set your local MySQL 8.0 credentials:

```ini
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=greencampus_db

DB_CONNECTION_LIMIT=10
DB_WAIT_FOR_CONNECTIONS=true
DB_QUEUE_LIMIT=0
ALLOW_JSON_FALLBACK=true
JWT_SECRET=your_local_jwt_secret
```

---

## 2. Running the Migration Safely

Once MySQL 8.0 is running on `localhost:3306` and credentials are configured in `server/.env`:

```powershell
cd "c:\Users\sriram\OneDrive\Desktop\GEN AI PROJ\green-campus\server"
node ../database/migrate.js
```

This creates `greencampus_db`, initializes all **13 InnoDB tables** (`IF NOT EXISTS`), and populates initial reference data without dropping existing user data.

---

## 3. Verifying Database Health

Start the backend (`node server/server.js`) and run:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:3001/api/health/database" -Method GET | ConvertTo-Json -Depth 4
```

### Reported Storage Modes
- `mysql_connected` (`status: "healthy"`): Connected to `greencampus_db` with all 13 expected tables available.
- `json_fallback_active` (`status: "disconnected"`): Local MySQL unreachable or credentials unconfigured; local JSON fallback store (`server/greencampus-store.json`) is explicitly active for local development (`ALLOW_JSON_FALLBACK=true`).
- `storage_unavailable` (`status: "disconnected"`): MySQL disconnected and fallback explicitly disabled (`ALLOW_JSON_FALLBACK=false`).

---

## 4. Schema Overview (13 Tables)
1. `users` — Accounts and `bcryptjs` hashes
2. `campus_buildings` — Facility specs, occupancy, floor area, solar count, sustainability score
3. `emission_factors` — Region-aware carbon coefficients with provenance
4. `campus_activities` — Raw electricity, transit, and waste activity inputs
5. `calculation_history` — Audited gross, avoided, and net carbon totals with region & uncertainty
6. `calculation_details` — Locked factor snapshots and deterministic formulas per calculation
7. `ai_recommendations` — Gemini insights with status, department, and measured reductions
8. `recommendation_sources` — Citation titles & verification status
9. `scenarios` — Saved What-If interventions
10. `scenario_results` — Deterministic recalculated savings
11. `sustainability_targets` — Institutional climate goals & progress
12. `anomaly_alerts` — Facility statistical deviation alerts
13. `sustainability_scores` — Historical facility score logs
