# GreenCampus – Capstone Project Development Roadmap & 7-Part Weekly Schedule

**Repository:** `2520030218_genAi_sec-4`  
**Project Folder:** `Project/`  
**Author:** `srir49639-dotcom` (`srir49639@gmail.com`)  
**Core Pillars:**
1. Deterministic EPA Carbon Calculation Engine
2. Google Gemini Generative AI Model Grounding
3. Interactive Three.js 3D Campus Digital Twin
4. MySQL 8.0 Enterprise Database Architecture

---

## 📅 7-Part Weekly Milestone Schedule

### ✅ Part 1: Frontend Part 1 – Core Foundation & 3D Landing Experience
- **Deliverables:**
  - Modern TypeScript, Vite, React 19, and TailwindCSS application scaffolding.
  - Core navigation layouts (`Layout.tsx`, `Navbar.tsx`, `Sidebar.tsx`).
  - Foundational Three.js / React Three Fiber canvas engine (`CanvasContainer.tsx`, `SceneSetup.tsx`, `FloatingParticles.tsx`).
  - Interactive 3D Landing Page featuring rotating 3D Earth (`Earth3D.tsx`), miniature 3D campus model (`CampusModel3D.tsx`), solar panels, wind turbines, and live sustainability metrics.
  - Complete TypeScript domain models (`src/types/index.ts`) and API client abstractions (`src/utils/api.ts`).

### ✅ Part 2: Frontend Part 2 – Complete Operational Modules & Dedicated 3D Scenes
- **Deliverables:**
  - Executive Dashboard with 3D Digital Twin Nexus (`DashboardTwin3D.tsx`) and 4 orbiting metric nodes.
  - Interactive 3D Campus Explorer (`CampusExplorerPage.tsx`) with 4 telemetry overlay modes and 2D fallback.
  - Campus Impact Calculator (`ImpactCalculatorPage.tsx`) with 4 dedicated 3D stream models (`EnergyGrid3D.tsx`, `TransitFleet3D.tsx`, `WasteSegregation3D.tsx`, `CarbonSphere3D.tsx`).
  - What-If Decarbonization Simulator (`ImpactLabPage.tsx`) with real-time luminescence feedback.
  - Strategic Scenario Comparison (`ScenarioComparisonPage.tsx`) with 3D Spatial Roadmap Visualizer (`ScenarioComparison3D.tsx`).
  - Gemini AI Sustainability Advisor (`AIAssistantPage.tsx`) with 3D Neural Intelligence Orb (`AIOrb3D.tsx`).
  - Institutional Compliance Reports (`ReportsPage.tsx`) with 3D Holographic Audit Dossier (`ReportBinder3D.tsx`).
  - System Infrastructure & Settings (`SettingsPage.tsx`) with 3D Spatial Server Node (`ServerNode3D.tsx`).

### ✅ Part 3: MySQL 8.0 Database Schema, Seed Data & Migration Runner
- **Deliverables:**
  - Normalized MySQL 8.0 relational schema (`database/schema.sql`) with foreign keys and performance indexes.
  - Realistic institutional baseline seed dataset (`database/seed.sql`) covering campus buildings, telemetry logs, targets, and scenario benchmarks.
  - Automated Node.js schema migration runner (`database/migrate.js`) and database setup guide (`database/README.md`).
  - Safe environment configuration template (`server/.env.example`) without hardcoded secrets.

### ✅ Part 4: MySQL Connection Pooling & Persistence Abstraction Layer
- **Deliverables:**
  - Reusable MySQL 8.0 connection pool (`server/mysql_pool.js`) with transaction support and graceful error recovery.
  - Normalized async data access layer (`server/db_mysql.js`) and resilient fallback persistence store (`server/db.js`).
  - Backend dependency manifests (`server/package.json`, `server/pnpm-workspace.yaml`, `server/pnpm-lock.yaml`).

### ✅ Part 5: Backend Express Core, JWT Authentication & Deterministic Carbon Engine
- **Deliverables:**
  - Core Express.js API server setup (`server/server.js`) and genuine MySQL health check (`GET /api/health/database`).
  - JWT user authentication (`register`, `login`, `profile`) and building/activity CRUD endpoints.
  - Multi-regional emission factor profiles (`US_EGRID`, `UK_DEFRA`, `EU_AVERAGE`, `INDIA_CEA`, `GLOBAL_DEFAULT`).
  - Deterministic EPA/DEFRA/WARM carbon footprint calculation engine (`POST /api/calculate/impact`).

### ✅ Part 6: Google Gemini AI Grounded Router, Redesigned UI & Real-Campus 3D Digital Twin
- **Deliverables:**
  - Google Gemini Generative AI integration (`gemini-flash-lite-latest`) grounded in live campus telemetry.
  - Distinct visual identities across all 9 pages (`src/styles/pageThemes.ts`), real U-shaped campus 3D architecture (`CampusModel3D.tsx`, `CampusViewport3D.tsx`, `LandingHero3D.tsx`), and interactive overlays.
  - Windows One-Click Local Launcher & Shutdown scripts (`START_GREENCAMPUS.bat`, `start-greencampus.ps1`, `STOP_GREENCAMPUS.bat`, `stop-greencampus.ps1`).

### ✅ Part 7 (Current Commit): End-to-End Verification, Full Documentation & Release Sync
- **Deliverables:**
  - 15-point automated end-to-end verification suite (`server/test_e2e.mjs`).
  - Complete system architecture, Gemini integration, database setup, audit, and test report docs (`docs/`).
  - Updated project root documentation (`README.md`) and lockfiles (`pnpm-lock.yaml`).
