# GreenCampus Platform – System Architecture & Technical Specifications

> **Auditable Decarbonization Decision-Support Platform & 3D Spatial Digital Twin**  
> *Standards Compliance: EPA eGRID 2024, DEFRA/DESNZ 2024, EEA 2024, CEA India v19, EPA WARM v15, ISO 14064, ASHRAE 90.1*

---

## 1. Executive Summary & Four Core Pillars

GreenCampus is an enterprise-grade full-stack environmental intelligence platform engineered to transition educational and corporate campuses from static retrospective reporting into proactive, predictive decarbonization governance.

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

## 2. High-Level Architecture & Component Flow

```mermaid
flowchart TD
    subgraph UI_Layer["Frontend Presentation Layer (React 19, Vite, Tailwind CSS, Three.js)"]
        Nav["Persistent SaaS Sidebar (9 Nav Items)"]
        Dashboard["Intelligent Executive Dashboard"]
        Calculator["Campus Impact Calculator (Wizard & CSV)"]
        ImpactLab["Impact Lab (What-If 3D Simulator)"]
        Scenarios["Scenario Comparison & Matrix"]
        Campus3D["3D Campus Digital Twin & 2D Floorplan"]
        SettingsPage["Settings & Multi-Region Factor Selector"]
    end

    subgraph API_Layer["Backend Service Layer (Node.js, Express.js ES Modules)"]
        Router["Express RESTful API Gateway"]
        CalcEngine["Deterministic Carbon Calculator"]
        AIRouter["Google Gemini Router (gemini-flash-lite)"]
        DBBridge["MySQL 8.0 Service Bridge & Resilience Pool"]
    end

    subgraph Data_Layer["Storage & Data Persistence"]
        MySQL[("MySQL 8.0 Primary Store (greencampus_db)")]
        FallbackStore[("Zero-Data-Loss Failover Store (JSON/Memory)")]
    end

    UI_Layer <-->|REST API / JSON| API_Layer
    CalcEngine -->|Locked Conversions| DBBridge
    AIRouter -->|Verified Context Tools| CalcEngine
    DBBridge <-->|Connection Pool / Transactions| MySQL
    DBBridge -.->|Auto-Failover on Disconnect| FallbackStore
```

---

## 3. Mathematical Carbon Accounting Engine

The calculation engine is strictly deterministic and auditable. Generative AI is never permitted to calculate emission figures.

### 3.1 Scope 2: Building Electricity
$$\text{Emissions}_{\text{electricity}} = \text{Consumption (kWh)} \times \text{Factor}_{\text{region}} \left(\frac{\text{kg CO}_2\text{e}}{\text{kWh}}\right)$$

#### Regional Electricity Grid Emission Factors
| Region Code | Region / Standard | Grid Factor ($\text{kg CO}_2\text{e}/\text{kWh}$) | Uncertainty | Source Agency |
|---|---|---|---|---|
| `US_EGRID` | United States National Average | **0.4170** | $\pm 3.5\%$ | EPA eGRID 2024 |
| `UK_DEFRA` | United Kingdom Grid | **0.2071** | $\pm 2.8\%$ | UK DESNZ / DEFRA 2024 |
| `EU_AVERAGE` | European Union Member States | **0.2300** | $\pm 4.0\%$ | European Environment Agency (EEA) |
| `INDIA_CEA` | India National Grid | **0.7160** | $\pm 4.5\%$ | Central Electricity Authority v19 |
| `GLOBAL_DEFAULT` | Global Grid Default | **0.4360** | $\pm 5.0\%$ | International Energy Agency (IEA) |

### 3.2 Scope 1: Transit & Fleet Operations
$$\text{Emissions}_{\text{transit}} = \text{Distance (km)} \times \text{Factor}_{\text{vehicle, fuel}} \left(\frac{\text{kg CO}_2\text{e}}{\text{km}}\right)$$
- Diesel Campus Shuttle: $0.890\text{ kg CO}_2\text{e}/\text{km}$
- Electric Campus Shuttle: $0.280\text{ kg CO}_2\text{e}/\text{km}$
- Gasoline Passenger Fleet Car: $0.170\text{ kg CO}_2\text{e}/\text{km}$
- Diesel Passenger Fleet Car: $0.171\text{ kg CO}_2\text{e}/\text{km}$
- Fleet Delivery Van: $0.245\text{ kg CO}_2\text{e}/\text{km}$

### 3.3 Scope 3 (Category 5): Waste Stream & Recycling Credits
In compliance with the GHG Protocol Scope 3 Standard and EPA WARM v15, **avoided recycling credits are explicitly separated from gross emissions**:

$$\text{Emissions}_{\text{gross}} = \text{Electricity} + \text{Transit} + \sum (\text{Waste}_{\text{positive}})$$
$$\text{Emissions}_{\text{avoided}} = |\text{Recycled Plastic} \times (-1.20)| + |\text{Recycled Paper} \times (-0.85)|$$
$$\text{Emissions}_{\text{net}} = \max\left(0, \text{Emissions}_{\text{gross}} - \text{Emissions}_{\text{avoided}}\right)$$

---

## 4. Database Architecture & Schema (MySQL 8.0)

```mermaid
erDiagram
    USERS ||--o{ CAMPUS_ACTIVITIES : logs
    CAMPUS_BUILDINGS ||--o{ CAMPUS_ACTIVITIES : hosts
    CAMPUS_BUILDINGS ||--o{ SUSTAINABILITY_SCORES : receives
    CAMPUS_BUILDINGS ||--o{ ANOMALY_ALERTS : monitors
    CAMPUS_ACTIVITIES ||--o{ CARBON_CALCULATIONS : audits
    CARBON_CALCULATIONS ||--o{ AI_RECOMMENDATIONS : generates
    SCENARIOS ||--o{ SCENARIO_RESULTS : calculates
    USERS ||--o{ SCENARIOS : creates

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role
        timestamp created_date
    }

    CAMPUS_BUILDINGS {
        int id PK
        string name
        string type
        int occupants
        int area_sqft
        int solar_panels
        decimal sustainability_score
        timestamp created_date
    }

    CAMPUS_ACTIVITIES {
        int id PK
        int building_id FK
        string activity_category
        decimal activity_quantity
        string measurement_unit
        date reporting_start_date
        date reporting_end_date
    }

    CARBON_CALCULATIONS {
        int id PK
        int activity_id FK
        string title
        string region_code
        decimal gross_emissions_kg
        decimal avoided_emissions_kg
        decimal total_kg_co2e
        decimal total_tonnes_co2e
        string uncertainty_rating
        json breakdown_json
    }

    AI_RECOMMENDATIONS {
        int id PK
        int calculation_id FK
        string title
        text description
        string priority
        string status
        string responsible_department
        date target_completion_date
        decimal estimated_reduction_kg
        decimal actual_measured_reduction_kg
        json references_json
    }

    SCENARIOS {
        string id PK
        string scenario_name
        json adjustments
        decimal estimated_cost_usd
        decimal payback_years
    }

    ANOMALY_ALERTS {
        int id PK
        int building_id FK
        string severity
        decimal percentage_deviation
        text description
        text ai_hypothesis
        timestamp created_date
        timestamp resolved_at
    }
```

---

## 5. API Endpoint Specifications

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health/database` | Live MySQL 8.0 connection probe with latency (ms) |
| `GET` | `/api/emission-factors/regions` | Returns all 5 supported regional grid profiles |
| `POST` | `/api/calculate/impact` | Deterministic emission engine supporting region selection |
| `GET` | `/api/calculations` | Historical calculation audit records |
| `POST` | `/api/ai/impact-recommendations` | Gemini recommendations generation with ASHRAE references |
| `GET` | `/api/ai/briefing` | Dynamic Gemini executive briefing based on live DB |
| `GET` | `/api/analytics/anomalies` | Active facility anomalies with technical AI hypotheses |
| `GET` | `/api/actions` | Tracked sustainability action items across departments |
| `PATCH` | `/api/actions/:id/assign` | Assigns action department, target date, and status |
| `GET` | `/api/buildings/rankings` | Fair normalized EUI (kWh/sqft) and occupant metrics |
| `POST` | `/api/simulate/scenario` | What-If simulation engine with tangible equivalents |
| `POST` | `/api/ai/analyze-scenarios` | Gemini 7-question strategic scenario comparison |
| `GET` | `/api/ai/status` | Gemini API connection, latency, and approved tools |

---

## 6. Resilience & Production Deployment Notes

1. **MySQL Resilience Bridge**: Uses `mysql2/promise` connection pooling with automatic keep-alive. If MySQL is temporarily offline, the service seamlessly engages the in-memory transactional fallback store, preventing user disruptions.
2. **Generative AI Guardrails**: All Gemini calls run through structured JSON schema enforcement and system prompts that restrict outputs to actionable advice backed by scientific citations.
3. **Environment Isolation**: Database passwords and API keys are strictly configured via environment variables (`.env`).
