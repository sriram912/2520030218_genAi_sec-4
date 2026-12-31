# 🌿 GreenCampus Platform • Enterprise Environmental Intelligence & 3D Spatial Digital Twin

[![Build Status](https://img.shields.io/badge/Build-Passing-emerald)](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GREENCAMPUS_TEST_REPORT.md)
[![Database](https://img.shields.io/badge/Database-MySQL%208.0%20(Pool)-blue)](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/server/mysql_pool.js)
[![AI Engine](https://img.shields.io/badge/AI-Google%20Gemini%20Flash%20Lite-teal)](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/server/server.js)
[![Accounting](https://img.shields.io/badge/Accounting-EPA%20eGRID%20%7C%20DEFRA%20%7C%20EEA-amber)](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GREENCAMPUS_ARCHITECTURE.md)

GreenCampus is an enterprise-grade decarbonization decision-support platform that transforms university and institutional environmental monitoring. It integrates auditable multi-regional carbon math, 3D WebGL digital twins, Google Gemini Generative AI, and MySQL 8.0 enterprise storage to deliver a futuristic climate intelligence experience.

---

## 🌟 The Four Core Pillars

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                          GREENCAMPUS FOUR CORE PILLARS                         │
├────────────────────┬────────────────────┬────────────────────┬─────────────────┤
│ 1. DETERMINISTIC   │ 2. GOOGLE GEMINI   │ 3. 3D DIGITAL TWIN │ 4. MYSQL 8.0    │
│    MATH ENGINE     │    GENERATIVE AI   │    SPATIAL ENGINE  │    DATABASE     │
├────────────────────┼────────────────────┼────────────────────┼─────────────────┤
│ • Locked formulas  │ • Live Gemini API  │ • React Three Fiber│ • Connection    │
│ • Zero hallucinated│ • Function calling │ • Environmental    │   pooling (10)  │
│   calculations     │ • Verified ASHRAE/ │   intensity overlay│ • ACID safety   │
│ • Scope 1, 2, 3    │   WARM citations   │ • Real-time shader │ • Zero-loss     │
│ • Gross vs avoided │ • Graceful offline │   color sync       │   failover      │
│   offsets separated│   fallbacks        │ • 2D low-spec mode │ • Strict schema │
└────────────────────┴────────────────────┴────────────────────┴─────────────────┘
```

---

## 🚀 Key Modules & Architecture

### 1. 🧭 Persistent SaaS Sidebar & Navigation Suite
- **9 Core Workflows:**
  1. `Overview` (`/dashboard`)
  2. `Campus Data` (`/calculator?tab=history`)
  3. `Impact Calculator` (`/calculator`)
  4. `AI Insights` (`/ai`)
  5. `Impact Lab` (`/simulator`)
  6. `Scenario Comparison` (`/scenarios`)
  7. `3D Campus` (`/campus`)
  8. `Reports` (`/reports`)
  9. `Settings` (`/settings`)
- **System Top Bar:** Live MySQL 8.0 connection latency indicator, active Gemini AI status badge, and quick audit triggers.

### 2. 📊 Intelligent Executive Dashboard (`/dashboard`)
- **Executive KPI Cards:** Gross Scope 1, 2, 3 footprint, avoided recycling credits, net audited footprint, electricity consumption, and campus green score.
- **Dynamic Gemini Briefing:** "Your Campus Intelligence Briefing" automatically synthesizes high-level executive bullet points from live verified database records.
- **Facility Anomaly Alerts:** Flags $>20\%$ shifts in energy consumption with AI technical hypotheses.
- **Sustainability Action Tracker:** Interactive workflow state cycling (`Planned` → `In Progress` → `Completed`) with department assignments.
- **Fair Building Rankings:** Energy Use Intensity (EUI in $\text{kWh}/\text{sqft}$) and emissions per occupant.

### 3. 🧮 Campus Impact Calculator (`/calculator`)
- **Dual Input Modes:** Standard form mode or guided 8-step wizard mode.
- **Multi-Regional Factor Libraries:** Instant selection between US Average (EPA eGRID 2024), UK (DEFRA 2024), EU Average (EEA 2024), India Grid (CEA v19), and Global Average (IEA 2023).
- **CSV Data Import Modal:** Parse utility bills and fleet spreadsheets directly into activity parameters.
- **Transparent Formula Breakdowns:** Displays explicit mathematical multiplication formulas, emission factors, and scientific uncertainty index (e.g. $\pm 3.5\%$).

### 4. 🔮 What-If Impact Lab Simulator (`/simulator`)
- **Real-Time Sliders:** Experiment with proactive operational reductions across electricity, transit, and solid waste.
- **Tangible Carbon Equivalents:**
  - Urban trees planted equivalent ($\sim 21.8\text{ kg CO}_2/\text{yr}$)
  - Passenger vehicles removed from roads ($\sim 383\text{ kg CO}_2/\text{mo}$)
  - Estimated utility dollar savings
- **Scenario Management:** Reset, duplicate variant, save to comparison pool, and launch side-by-side scenario matrix.

### 5. 🏛️ 3D Campus Digital Twin & 2D Fallback (`/campus`)
- **Isometric 3D Spatial Model:** 10 interactive buildings, procedural trees, perimeter wind turbines, and central solar canopy.
- **Environmental Intelligence Overlay:**
  - *Default Architectural Materials*
  - *Color by Carbon Intensity* (Red: high load, Amber: moderate, Emerald: low)
  - *Color by Green Score* (Emerald $\ge 75$, Sky 68-74, Amber $<68$)
  - *Flag Stale Telemetry*
- **Low-Spec 2D Static Floorplan:** Instant toggle to high-contrast 2D grid for low-spec hardware or battery saving.

### 6. ⚙️ Institutional Settings & Diagnostics (`/settings`)
- **Active Grid Factor Configuration:** Choose default regional profile and view uncertainty margins.
- **MySQL 8.0 Diagnostic Probe:** Test live connection latency, pool capacity, and database state.
- **Gemini Model Health:** Ping test and inspect approved function calling tools list.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS, Lucide React, Recharts |
| **3D Engine** | Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei` |
| **Backend** | Node.js (ES Modules), Express.js, `mysql2/promise`, `bcrypt` |
| **Database** | MySQL 8.0 (`greencampus_db`) + Zero-Loss Transactional Fallback |
| **AI Router** | Google Generative AI SDK, `gemini-flash-lite-latest` |

---

## 🏁 Quick Start Guide

### 1. Installation
```bash
cd green-campus
pnpm install
```

### 2. Configure Environment (`server/.env`)
```ini
PORT=3001
GEMINI_API_KEY=your_gemini_api_key

# MySQL 8.0 Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=greencampus_db
```

### 3. Start Backend API Server
```bash
pnpm server
# Backend runs on http://127.0.0.1:3001
```

### 4. Start Frontend Development Server
```bash
pnpm dev
# Frontend runs on http://localhost:5173
```

### 5. Run Automated Verification Test Suite
```bash
node server/test_e2e.mjs
# Executes all 12 end-to-end integration test suites
```

---

## 📚 Comprehensive Documentation

- [System Architecture & Data Flow](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GREENCAMPUS_ARCHITECTURE.md)
- [Codebase Audit & Gap Analysis](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GREENCAMPUS_AUDIT.md)
- [Verification & Test Report](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GREENCAMPUS_TEST_REPORT.md)
- [MySQL 8.0 Local Database Setup Guide](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/DATABASE_SETUP.md)
- [Google Gemini AI Grounding & Tool-Calling Guide](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/docs/GEMINI_INTEGRATION.md)
- [MySQL Database Schema](file:///c:/Users/sriram/OneDrive/Desktop/GEN%20AI%20PROJ/green-campus/database/schema.sql)
