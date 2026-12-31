# GreenCampus Google Gemini Generative AI Integration Guide

**Configured Model:** `gemini-flash-lite-latest`  
**SDK:** `@google/generative-ai`  
**Credential Handling:** Backend-only via `GEMINI_API_KEY` in `server/.env` (never exposed to browser)

---

## 1. Grounded Architecture & Non-Hallucination Policy

GreenCampus enforces strict separation between **deterministic math** and **generative explanation**:
- All carbon emission numbers, unit conversions, regional electricity factors, and scenario savings are computed deterministically inside `server/server.js`.
- Gemini is used for narrative briefings, actionable engineering recommendations, conversational guidance, anomaly hypotheses, and multi-scenario comparisons using verified backend results.

---

## 2. Approved Tool Calling Flow (`POST /api/ai/chat`)

```text
USER QUESTION
      |
      v
GEMINI MODEL (Function Declarations)
      |
      v
BACKEND AI ROUTER (Strict 9-Tool Allow-List Check)
      |
      v
VALIDATED DETERMINISTIC CALCULATOR / MYSQL SERVICE
      |
      v
STRUCTURED RESULTS
      |
      v
GEMINI EXPLANATION
      |
      v
FRONTEND UI (AIOrb3D synced to real request state)
```

### Approved Allow-List Tools (9 Total)
1. `calculate_electricity_emissions`
2. `calculate_transport_emissions`
3. `calculate_waste_emissions`
4. `calculate_total_emissions`
5. `get_emission_breakdown`
6. `compare_building_emissions`
7. `analyze_emission_trends`
8. `simulate_emission_reduction`
9. `get_sustainability_metrics`

---

## 3. Citation Registry & Honest Status Rules

- **Verified Citation Guard:** `validateCitations()` in `server/server.js` checks references against `VERIFIED_REFERENCES` (ASHRAE 90.1-2022, EPA eGRID 2024, EPA WARM v15, Labs21, FTA Playbook, ISO 50001, ISO 14064-1, DOE Smart Energy Analytics, UK DESNZ/DEFRA, CEA India v19). Any unrecognized reference is tagged as unverified guidance rather than fabricated.
- **Honest Health Check:** `GET /api/ai/status` executes a live `ping` check with an 8s timeout. `Navbar.tsx` and `SettingsPage.tsx` display **GEMINI LIVE** only when `connected === true` and honestly report **AI FALLBACK** or disconnected diagnostics otherwise.
- **Request Timeouts & Fallbacks:** Gemini calls use a 15-second `withTimeout()` guard; if rate-limited or offline, the backend provides clearly labeled deterministic fallback outputs (`provider: "deterministic-fallback"`).
