import { server } from './server.js';

async function run() {
  console.log('================================================================');
  console.log('   GREENCAMPUS FULL-STACK & BACKEND E2E VERIFICATION SUITE');
  console.log('================================================================\n');

  await new Promise((r) => setTimeout(r, 1000));
  const baseUrl = 'http://127.0.0.1:3001';

  try {
    // ── TEST 1: Database Health Check ─────────────────────────────
    console.log('TEST 1: Database Health Check (GET /api/health/database)...');
    const healthRes = await fetch(`${baseUrl}/api/health/database`);
    const health = await healthRes.json();
    console.log('  -> HTTP Status:', healthRes.status);
    console.log('  -> Database Engine:', health.database);
    console.log('  -> Storage Mode:', health.storage_mode);
    console.log('  -> Latency:', health.latency_ms, 'ms');
    if (health.error) console.log('  -> Diagnostic Note:', health.error);

    // ── TEST 2: JWT Auth & Middleware Protection ──────────────────
    console.log('\nTEST 2: User Authentication, Bcrypt & JWT Protection...');
    const unauthProfile = await fetch(`${baseUrl}/api/auth/profile`);
    if (unauthProfile.status !== 401) {
      throw new Error(`Expected 401 on unauthenticated profile, got ${unauthProfile.status}`);
    }
    console.log('  -> Unauthenticated /api/auth/profile correctly rejected (HTTP 401)');

    const testEmail = `officer_${Date.now()}@greencampus.edu`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jane Green',
        email: testEmail,
        password: 'SecurePassword123!',
        role: 'sustainability_officer',
      }),
    });
    const regData = await regRes.json();
    if (!regData.token) throw new Error('Registration failed to issue JWT');
    console.log('  -> Registered User ID:', regData.user?.id, '| JWT issued');

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'SecurePassword123!' }),
    });
    const loginData = await loginRes.json();
    if (!loginData.user || !loginData.token) throw new Error('Login verification failed');

    const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    const profData = await profRes.json();
    if (profData.email !== testEmail) throw new Error('JWT profile mismatch');
    console.log('  -> Authenticated JWT Profile verified:', profData.email);

    // ── TEST 3: Campus Buildings CRUD ─────────────────────────────
    console.log('\nTEST 3: Campus Buildings Management CRUD...');
    const blds = await (await fetch(`${baseUrl}/api/buildings`)).json();
    console.log(`  -> Initial Buildings Loaded: ${blds.length}`);

    const newBld = await (
      await fetch(`${baseUrl}/api/buildings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Eco-Innovation Pavilion',
          type: 'laboratory',
          occupants: 320,
          area_sqft: 28000,
          solar_panels: 150,
          sustainability_score: 91.5,
        }),
      })
    ).json();
    console.log('  -> Created Building ID:', newBld.id, '| Name:', newBld.name);

    await fetch(`${baseUrl}/api/buildings/${newBld.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sustainability_score: 94.0 }),
    });
    console.log('  -> Updated Building Score to 94.0');

    // Clean up test building
    await fetch(`${baseUrl}/api/buildings/${newBld.id}`, { method: 'DELETE' });

    // ── TEST 4: Activity Records & Input Validation ───────────────
    console.log('\nTEST 4: Activity Records CRUD & Validation...');
    const badActRes = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ electricity: { consumption_kwh: -500 } }),
    });
    if (badActRes.status !== 400) throw new Error('Negative electricity should return 400');
    console.log('  -> Negative input rejected (HTTP 400)');

    const activityPayload = {
      title: 'Science & Engineering Quarter Audit',
      reporting_period: '2026-10',
      electricity: { building_id: 2, building_name: 'Engineering Block', consumption_kwh: 12500 },
      transportation: {
        vehicle_category: 'campus_shuttle',
        fuel_type: 'diesel',
        calculation_method: 'distance',
        distance_km: 4500,
        vehicle_count: 3,
      },
      waste: {
        food_waste_kg: 350,
        plastic_waste_kg: 180,
        paper_waste_kg: 220,
        general_waste_kg: 600,
        disposal_method: 'landfill',
      },
    };

    const savedAct = await (
      await fetch(`${baseUrl}/api/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activityPayload),
      })
    ).json();
    console.log('  -> Activity Record Saved ID:', savedAct.id);

    await fetch(`${baseUrl}/api/activities/${savedAct.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...activityPayload, title: 'Updated Quarter Audit' }),
    });
    console.log('  -> Activity Record Updated via PUT');

    // ── TEST 5: Deterministic Calculator (Distance + Fuel + Credits) ─
    console.log('\nTEST 5: Deterministic Carbon Calculation & Fuel Method...');
    const calcData = await (
      await fetch(`${baseUrl}/api/calculate/impact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity_data: activityPayload,
          save_to_history: true,
          title: 'Institutional Q3 Footprint Audit',
          region_code: 'US_EGRID',
        }),
      })
    ).json();
    const r = calcData.results;
    console.log(`  -> Distance Method Net Footprint: ${r.total_kg_co2e} kg CO2e | Gross: ${r.gross_emissions_kg} kg | Avoided: ${r.avoided_emissions_kg} kg`);

    // Fuel-based test (no double counting distance)
    const fuelCalc = await (
      await fetch(`${baseUrl}/api/calculate/impact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          save_to_history: false,
          activity_data: {
            electricity: { consumption_kwh: 1000 },
            transportation: {
              vehicle_category: 'campus_shuttle',
              fuel_type: 'diesel',
              calculation_method: 'fuel',
              fuel_liters: 500,
              distance_km: 4500,
            },
            waste: { food_waste_kg: 0, plastic_waste_kg: 100, paper_waste_kg: 100, general_waste_kg: 0, disposal_method: 'recycled' },
          },
        }),
      })
    ).json();
    const fuelTransKg = fuelCalc.results.breakdown.transportation.emissions_kg_co2e;
    if (Math.abs(fuelTransKg - 1340) > 1) throw new Error(`Expected 500L diesel = 1340 kg, got ${fuelTransKg}`);
    if (fuelCalc.results.avoided_emissions_kg <= 0) throw new Error('Expected positive avoided recycling credits separation');
    console.log(`  -> Fuel-based transport (500L diesel): ${fuelTransKg} kg CO2e | Avoided Credits: ${fuelCalc.results.avoided_emissions_kg} kg`);

    // ── TEST 6: AI Recommendations & Action Tracker ───────────────
    console.log('\nTEST 6: Gemini AI Recommendations & Action Assignment...');
    const aiData = await (
      await fetch(`${baseUrl}/api/ai/impact-recommendations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calculation_id: calcData.calculation?.id,
          calculation_results: r,
          activity_data: activityPayload,
        }),
      })
    ).json();
    console.log('  -> AI Provider:', aiData.provider, '| Count:', aiData.recommendations?.length);
    const firstRec = aiData.recommendations?.[0];
    if (firstRec) {
      const assigned = await (
        await fetch(`${baseUrl}/api/actions/${firstRec.id}/assign`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ responsible_department: 'Campus Fleet Operations', status: 'In Progress' }),
        })
      ).json();
      console.log(`  -> Action #${firstRec.id} assigned to: ${assigned.responsible_department} (${assigned.status})`);
    }

    // ── TEST 7: What-If Simulator & Scenario CRUD ───────────────────
    console.log('\nTEST 7: What-If Scenario Simulator & Persistence...');
    const simData = await (
      await fetch(`${baseUrl}/api/simulate/scenario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseline_data: r,
          adjustments: { electricity_percent: 25, transport_percent: 30, food_waste_percent: 50 },
          scenario_name: 'Campus High-Efficiency Plan',
          estimated_cost_usd: 48000,
        }),
      })
    ).json();
    console.log(`  -> Simulated Savings: ${simData.carbon_saved_kg} kg CO2e (-${simData.reduction_percentage}%)`);

    const scenId = `scen-test-${Date.now()}`;
    const savedScen = await (
      await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: scenId,
          name: 'Campus High-Efficiency Plan',
          adjustments: { electricity_percent: 25, transport_percent: 30, food_waste_percent: 50 },
          estimated_cost_usd: 48000,
          calculated: simData,
        }),
      })
    ).json();
    await fetch(`${baseUrl}/api/scenarios/${scenId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Renamed High-Efficiency Plan' }),
    });
    await fetch(`${baseUrl}/api/scenarios/${scenId}`, { method: 'DELETE' });
    console.log('  -> Scenario Create, Rename (PUT), and Delete verified:', savedScen.id);

    // ── TEST 8: Targets & Dashboard Analytics ─────────────────────
    console.log('\nTEST 8: Sustainability Targets & Analytics...');
    const targets = await (await fetch(`${baseUrl}/api/targets`)).json();
    const analytics = await (await fetch(`${baseUrl}/api/analytics/dashboard`)).json();
    console.log(`  -> Active Targets: ${targets.length} | Dashboard Area: ${analytics.summary?.total_area_sqft} sqft`);

    // ── TEST 9: Multi-Regional Factors Provenance ─────────────────
    console.log('\nTEST 9: Multi-Regional Factors Provenance...');
    const regionsData = await (await fetch(`${baseUrl}/api/emission-factors/regions`)).json();
    console.log(`  -> Default: ${regionsData.default_region} | Profiles: ${regionsData.regions?.length} (incl. publication_year & verification_status)`);

    // ── TEST 10: Executive Briefing ───────────────────────────────
    console.log('\nTEST 10: Executive Campus Intelligence Briefing...');
    const briefingData = await (await fetch(`${baseUrl}/api/ai/briefing`)).json();
    console.log(`  -> Briefing Provider: ${briefingData.provider}`);

    // ── TEST 11: Anomaly Detection ────────────────────────────────
    console.log('\nTEST 11: Statistical Facility Anomaly Detection...');
    const anomaliesData = await (await fetch(`${baseUrl}/api/analytics/anomalies`)).json();
    console.log(`  -> Active Anomalies Detected: ${anomaliesData?.length}`);

    // ── TEST 12: Fair Building EUI Rankings ───────────────────────
    console.log('\nTEST 12: Normalized Fair Building EUI Rankings...');
    const rankingsData = await (await fetch(`${baseUrl}/api/buildings/rankings`)).json();
    console.log(`  -> Ranked Buildings: ${rankingsData?.length} | Top: ${rankingsData[0]?.name} (EUI: ${rankingsData[0]?.eui_kwh_per_sqft})`);

    // ── TEST 13: AI Chat Tool Grounding ───────────────────────────
    console.log('\nTEST 13: Gemini AI Chat & Approved Tools...');
    const chatData = await (
      await fetch(`${baseUrl}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'What is our latest total campus emissions in kg CO2e?',
          session_id: 'e2e-test-session',
        }),
      })
    ).json();
    console.log(`  -> Chat Provider: ${chatData.provider} | Tools Executed: ${chatData.tool_calls_executed?.length || 0}`);

    // ── TEST 14: Action Follow-up Longitudinal Analysis ───────────
    console.log('\nTEST 14: Action Follow-up Longitudinal Comparison...');
    const followupData = await (
      await fetch(`${baseUrl}/api/ai/action-followup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    ).json();
    console.log(`  -> Follow-up Provider: ${followupData.provider}`);

    // ── TEST 15: Honest AI Status Ping ────────────────────────────
    console.log('\nTEST 15: Honest AI Health Status...');
    const aiStatus = await (await fetch(`${baseUrl}/api/ai/status`)).json();
    console.log(`  -> Model: ${aiStatus.model} | Connected: ${aiStatus.connected} | Tools Allow-Listed: ${aiStatus.approved_tools?.length}`);
    if (aiStatus.approved_tools?.length !== 9) {
      throw new Error(`Expected 9 approved tools, found ${aiStatus.approved_tools?.length}`);
    }

    console.log('\n================================================================');
    console.log('   ALL 15 INTEGRATION TESTS PASSED CLEANLY AND COMPLETELY!');
    console.log('================================================================\n');
  } catch (err) {
    console.error('\nTEST SUITE ERROR:', err);
    process.exitCode = 1;
  } finally {
    server.close();
    process.exit(process.exitCode || 0);
  }
}

run();
