# 🔍 GREENCAMPUS TECHNICAL ARCHITECTURE & CODEBASE AUDIT

**Audit Date:** December 7, 2026  
**Project:** GreenCampus – 3D Environmental Intelligence and Decarbonization Decision-Support Platform  
**Scope:** Full-Stack Local Windows Application (React 19 + Three.js + Express + Gemini AI + MySQL 8.0)

---

## 1. Executive Summary

GreenCampus implements four core technological pillars:
1. **Deterministic Carbon Calculation Engine** (`server/server.js`)
2. **Google Gemini Generative AI Router** (`gemini-flash-lite-latest`)
3. **Website-Wide Interactive 3D Digital Twin** (Three.js + React Three Fiber)
4. **MySQL 8.0 Persistent Database** (`greencampus_db` across 13 tables) with local development JSON fallback

This audit records the live inspection of all frontend routes, 3D scene components, backend REST APIs, security controls, database layer, and test coverage, identifying concrete gaps and remediation targets.

---

## 2. Codebase Inventory & Verification Status

### Frontend Pages (`/src/pages`)
| Path | Page | Status | Findings |
|---|---|---|---|
| `src/pages/LandingPage.tsx` | 3D Landing Hero | ✅ Working | Rotating `Earth3D`, miniature `CampusModel3D`, floating environmental stats. |
| `src/pages/DashboardPage.tsx` | Executive Dashboard | ⚠️ Needs Enhancements | Has `DashboardTwin3D`, Gemini Briefing, EUI rankings & Action Tracker, but lacks interactive Target Creation/Tracker UI, department assignment editor for actions, and live building data wiring inside `DashboardTwin3D`. |
| `src/pages/ImpactCalculatorPage.tsx` | Impact Calculator | ⚠️ Needs Enhancements | Has 8-step wizard, CSV import, 3D stream visualizers, and `CarbonSphere3D`, but transportation calculation ignores `fuel_liters` when fuel-based data is provided, and edit-existing-record / provenance labels need clarity. |
| `src/pages/ImpactLabPage.tsx` | What-If Simulator | ⚠️ Needs Enhancements | Instant deterministic sliders + `CampusModel3D` luminescence, plus Duplicate/Reset/Save; missing Rename & Delete controls for saved custom scenarios inside the lab. |
| `src/pages/ScenarioComparisonPage.tsx` | Scenario Matrix | ⚠️ Needs Enhancements | Has `ScenarioComparison3D`, but buttons scroll instead of dynamically switching the active 3D scenario preview; highlight cards contain static numeric fallbacks when financial inputs are absent. |
| `src/pages/CampusExplorerPage.tsx` | 3D Campus Explorer | ⚠️ Needs Enhancements | Missing `energy` (Energy Consumption) overlay option; bottom legend omits `stale` mode; `buildingDetail` assumes `readings` array instead of normalizing MySQL `activities` array. |
| `src/pages/AIAssistantPage.tsx` | AI Advisor | ⚠️ Needs Enhancements | Uses `AIOrb3D`, but backend `/api/ai/chat` did not execute Gemini native function calling across all 9 approved tools. |
| `src/pages/ReportsPage.tsx` | Compliance Reports | ⚠️ Needs Enhancements | Has `ReportBinder3D`, JSON export & print view, but lacks historical trends, AI recommendations, scenario comparisons, target progress, and methodology/data-quality sections. |
| `src/pages/SettingsPage.tsx` | System Settings | ⚠️ Security / Honesty Gap | `probeAi` `catch` block previously faked `connected: true` when backend failed; must honestly report offline/disconnected states and active storage mode. |
| `src/pages/SimulatorPage.tsx` | Legacy Simulator | ❌ Duplicate | Unused duplicate of `ImpactLabPage.tsx` (unreferenced in `App.tsx`). Candidate for safe removal. |

### 3D Components (`/src/components/3d`)
| Component | Domain | Optimization & Accessibility Audit |
|---|---|---|
| `CanvasContainer.tsx` | Shared WebGL Wrapper | Missing adaptive `dpr={[1, 2]}`, explicit WebGL capability check fallback, and clean context notice. |
| `Earth3D.tsx`, `CampusModel3D.tsx`, `FloatingParticles.tsx` | Landing & Explorer | Solid procedural geometry; `CampusModel3D` needs `'energy'` overlay mode. |
| `DashboardTwin3D.tsx` | Dashboard | Uses static array of 5 buildings instead of real `buildings` prop from database. |
| `EnergyGrid3D.tsx`, `TransitFleet3D.tsx`, `WasteSegregation3D.tsx`, `CarbonSphere3D.tsx` | Calculator | Visualizes electricity, transit, waste, and volumetric Scope rings; need `prefers-reduced-motion` guard. |
| `AIOrb3D.tsx`, `ScenarioComparison3D.tsx`, `ReportBinder3D.tsx`, `ServerNode3D.tsx` | AI, Scenarios, Reports, Settings | Distinct 3D environments; need `prefers-reduced-motion` guard and clean state synchronization. |

### Backend & Database (`/server`, `/database`)
| Path | Service | Findings & Security / Integration Gaps |
|---|---|---|
| `server/server.js` | Express API & AI Router | 1. **Critical Security Gap**: Line 41 contains hardcoded fallback `GEMINI_API_KEY` string.<br>2. **Auth Gap**: `jsonwebtoken` installed, but `/api/auth/login` & `/api/auth/register` do not issue or verify JWTs, and `/api/auth/profile` lacks middleware.<br>3. **DB Bypass**: `/api/campus/summary`, `/api/simulate`, `/api/emission-factors`, `/api/ai/chat` call `db.prepare(...)` directly instead of `mySQLService`.<br>4. **Calculator Gap**: Ignores `fuel_liters` for fuel-based transport calculation; regional profiles need provenance/year/verification status.<br>5. **Gemini Tool Calling**: Missing 3 of 9 approved tools (`calculate_electricity_emissions`, `calculate_transport_emissions`, `calculate_waste_emissions`) and native function-calling execution loop. |
| `server/mysql_pool.js` | MySQL Pool | Needs explicit `closePool()` graceful shutdown, table verification against all 13 tables, and honest `storage_mode` reporting. |
| `server/db_mysql.js` | Persistence Layer | 1. Hardcoded bypass for `admin@greencampus.edu` without password verification.<br>2. `saveCalculation()` ignores `region_code`, `gross_emissions_kg`, `avoided_emissions_kg`, `uncertainty_rating` columns.<br>3. `getAlerts()` returns empty `[]` in fallback instead of computing real statistical anomalies from sufficient historical records.<br>4. Stale `isMySQLActive` flag on connection failure/recovery. |
| `server/db.js` | JSON Fallback Store | Needs support for targets CRUD, anomalies, scores, buildings CRUD, and activity edits in local development mode when MySQL is unavailable. |
| `database/schema.sql` & `seed.sql` | MySQL 8.0 DDL & Seed | Clean 13-table 3NF schema. Local Windows check confirms MySQL 8.0 is installed (`Access denied for user 'root'@'localhost' (using password: NO)` because `server/.env` lacks `DB_*` credentials). |

---

## 3. Remediation Plan (Executed Across Phases 2–9)
1. **Stabilization:** Remove unused `SimulatorPage.tsx` duplicate; verify `oxlint` and `tsc -b`.
2. **Database Layer:** Harden `mysql_pool.js`, `db_mysql.js`, and `db.js` with honest storage reporting, graceful shutdown, full schema column persistence, and statistical anomaly detection.
3. **Backend Security & Carbon Engine:** Remove hardcoded API key, implement JWT auth middleware + rate limiting, route all endpoints through `mySQLService`, add fuel-consumption transport method & factor provenance.
4. **Gemini Grounding & Tool Calling:** Implement all 9 approved backend tools with native function calling, verified citation registry, and honest health checks.
5. **Frontend & 3D Synchronization:** Fix Navbar/Settings honesty, add `'energy'` overlay in Campus Explorer, wire real building data to `DashboardTwin3D`, make Scenario Comparison 3D interactive, upgrade Target/Action trackers, expand `ReportsPage`, and add adaptive DPR + reduced-motion guards across all 3D scenes.
6. **Verification & Documentation:** Expand `test_e2e.mjs`, verify frontend build + lint + E2E tests locally, and update all docs (`README.md`, `GREENCAMPUS_ARCHITECTURE.md`, `GREENCAMPUS_TEST_REPORT.md`, `DATABASE_SETUP.md`, `GEMINI_INTEGRATION.md`).
