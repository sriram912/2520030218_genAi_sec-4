# GreenCampus Platform – Verification & Test Report

> **Comprehensive Local End-to-End Verification**  
> *Test Run Date:* December 7, 2026  
> *Target System:* GreenCampus Local Windows Full-Stack Application  
> *Frontend Build:* `tsc -b && vite build` (Vite 8.3.8, React 19)  
> *Lint:* `oxlint` (0 errors, 136 warnings)  
> *AI Engine:* `gemini-flash-lite-latest`  

---

## 1. Automated Backend & Integration Test Suite (`node server/test_e2e.mjs`)

All **15 integration tests** executed cleanly (`Command exited with code 0`):

1. **Database Health Check (`GET /api/health/database`)**:
   - Executed genuine `SELECT 1` probe against MySQL 8.0 on `localhost:3306`.
   - Observed HTTP `503`, `Database Engine: MySQL 8.0 (Disconnected)`, `Storage Mode: json_fallback_active`, `Latency: 4 ms`, `Diagnostic Note: Access denied for user 'root'@'localhost' (using password: NO)` (expected until `DB_PASSWORD` is added to `server/.env` and migration is run).
2. **User Authentication, Bcrypt & JWT Protection**:
   - Unauthenticated `GET /api/auth/profile` properly rejected (`HTTP 401`).
   - `POST /api/auth/register` & `POST /api/auth/login` issued valid JWTs verified against `GET /api/auth/profile`.
3. **Campus Buildings CRUD**:
   - Loaded 10 baseline facilities; tested `POST`, `PUT` score update (`94.0`), and `DELETE` cleanup.
4. **Activity Records CRUD & Input Validation**:
   - Negative `consumption_kwh` properly rejected (`HTTP 400`).
   - Verified `POST /api/activities` and `PUT /api/activities/:id`.
5. **Deterministic Carbon Calculation & Fuel Method**:
   - Distance method: `10261 kg CO2e` (`Gross: 10261 kg | Avoided: 0 kg`).
   - Fuel-based method (`500L` diesel): `1340 kg CO2e` without double-counting distance; recycling avoided credits (`205 kg`) separated cleanly.
6. **Gemini AI Recommendations & Action Tracker Assignment**:
   - Verified recommendations persistence and `PATCH /api/actions/:id/assign` (`Campus Fleet Operations`, `In Progress`), including clean fallback when Gemini returned transient `503 Service Unavailable`.
7. **What-If Scenario Simulator & Scenario CRUD**:
   - Simulated `-26.4%` (`2705.8 kg CO2e` saved); verified `POST`, `PUT` rename, and `DELETE` on `/api/scenarios`.
8. **Sustainability Targets & Dashboard Analytics**:
   - Verified `1` active target and `225000 sqft` aggregated campus area.
9. **Multi-Regional Emission Factors & Provenance**:
   - Verified 5 regional profiles (`US_EGRID`, `UK_DEFRA`, `EU_AVERAGE`, `INDIA_CEA`, `GLOBAL_DEFAULT`) with `publication_year` and `verification_status`.
10. **Executive Campus Intelligence Briefing**:
    - Generated live via `gemini-flash-lite-latest`.
11. **Statistical Facility Anomaly Detection**:
    - Executed historical deviation check (returned `0` anomalies when all baseline meters are within $\pm 20\%$ bounds).
12. **Normalized Fair Building EUI Rankings**:
    - Ranked 10 buildings (`Top: Library`, EUI `0.32`).
13. **Gemini AI Chat & Approved Backend Tools**:
    - Verified tool-grounded execution (`Tools Executed: 2`) and safe fallback handling.
14. **Action Follow-up Longitudinal Comparison**:
    - Generated live via `gemini-flash-lite-latest`.
15. **Honest AI Health Status (`GET /api/ai/status`)**:
    - Confirmed `Model: gemini-flash-lite-latest | Connected: true | Tools Allow-Listed: 9`.

---

## 2. Frontend Lint & Build Verification

- **`npm run lint` (`oxlint`)**: Exited with code `0` (`0 errors`, `136 warnings` across 37 files).
- **`npm run build` (`tsc -b && vite build`)**: Exited with code `0` in `4.61s` (`3536 modules transformed`).
