-- ============================================================================
-- GREENCAMPUS SUSTAINABILITY INTELLIGENCE PLATFORM
-- DATABASE SEED DATA: MySQL 8.0 DML
-- Database: greencampus_db
-- ============================================================================

USE greencampus_db;

-- 1. SEED DEFAULT ADMIN USER
-- Password hash for 'Admin@123' generated with bcryptjs (salt rounds 10)
INSERT INTO users (id, name, email, password_hash, role) VALUES
(1, 'Campus Sustainability Director', 'admin@greencampus.edu', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- 2. SEED 10 CAMPUS BUILDINGS
INSERT INTO campus_buildings (id, name, type, occupants, area_sqft, floors, solar_panels, sustainability_score) VALUES
(1, 'Science Building', 'laboratory', 850, 68000.00, 4, 120, 84.50),
(2, 'Engineering Block', 'academic', 1200, 92000.00, 5, 180, 71.20),
(3, 'Library', 'academic', 1500, 54000.00, 3, 90, 89.00),
(4, 'Student Center', 'recreational', 2200, 48000.00, 2, 60, 76.50),
(5, 'Administration', 'administrative', 350, 32000.00, 3, 0, 68.00),
(6, 'Sports Complex', 'recreational', 950, 75000.00, 2, 140, 79.40),
(7, 'Dormitory A', 'residential', 600, 58000.00, 6, 80, 82.10),
(8, 'Cafeteria', 'dining', 1800, 26000.00, 1, 0, 62.80),
(9, 'Research Lab', 'laboratory', 450, 45000.00, 4, 110, 87.30),
(10, 'Auditorium', 'academic', 1100, 38000.00, 2, 0, 74.00)
ON DUPLICATE KEY UPDATE name=VALUES(name), sustainability_score=VALUES(sustainability_score);

-- 3. SEED REGION-AWARE EMISSION FACTORS
-- Dataset 1: US National Average (EPA eGRID / WARM)
INSERT INTO emission_factors (id, region_code, factor_key, factor_name, activity_category, activity_subtype, factor_value, measurement_unit, geographic_applicability, source_name, source_url, publication_year, reporting_boundary, scope_category, verification_status) VALUES
(1, 'US_EGRID', 'electricity_grid', 'US Grid Average Electricity Factor', 'electricity', 'grid_mix', 0.41700, 'kg CO2e / kWh', 'US Average eGRID', 'EPA eGRID 2023 Summary Tables', 'https://www.epa.gov/egrid', 2023, 'Scope 2 Location-Based', 'Scope 2', 'verified'),
(2, 'US_EGRID', 'transport_passenger_car_petrol', 'Passenger Car Gasoline Combustion', 'transportation', 'passenger_car_petrol', 0.17000, 'kg CO2e / km', 'National Average', 'EPA GHG Emission Factors Hub', 'https://www.epa.gov/climateleadership/ghg-emission-factors-hub', 2023, 'Scope 1 Mobile Combustion', 'Scope 1', 'verified'),
(3, 'US_EGRID', 'transport_passenger_car_diesel', 'Passenger Car Diesel Combustion', 'transportation', 'passenger_car_diesel', 0.17100, 'kg CO2e / km', 'National Average', 'EPA GHG Emission Factors Hub', 'https://www.epa.gov/climateleadership/ghg-emission-factors-hub', 2023, 'Scope 1 Mobile Combustion', 'Scope 1', 'verified'),
(4, 'US_EGRID', 'transport_passenger_car_electric', 'Electric Vehicle Grid Draw', 'transportation', 'passenger_car_electric', 0.05300, 'kg CO2e / km', 'US Average Grid', 'EPA GHG Emission Factors Hub', 'https://www.epa.gov/climateleadership/ghg-emission-factors-hub', 2023, 'Scope 2 Mobile Draw', 'Scope 2', 'verified'),
(5, 'US_EGRID', 'transport_campus_shuttle_diesel', 'Campus Transit Bus (Diesel)', 'transportation', 'campus_shuttle_diesel', 0.89000, 'kg CO2e / km', 'US Transit Fleet Average', 'Federal Transit Administration (FTA) / EPA', 'https://www.transit.dot.gov', 2023, 'Scope 1 Fleet Transit', 'Scope 1', 'verified'),
(6, 'US_EGRID', 'transport_campus_shuttle_electric', 'Campus Transit Bus (Battery Electric)', 'transportation', 'campus_shuttle_electric', 0.28000, 'kg CO2e / km', 'US Transit Fleet Average', 'FTA Zero-Emission Fleet Toolkit', 'https://www.transit.dot.gov', 2023, 'Scope 2 Fleet Transit', 'Scope 2', 'verified'),
(7, 'US_EGRID', 'waste_food_landfill', 'Food Waste Anaerobic Landfill Degradation', 'waste', 'food_landfill', 1.15000, 'kg CO2e / kg', 'US Municipal Landfill Average', 'EPA Waste Reduction Model (WARM) v15', 'https://www.epa.gov/warm', 2023, 'Scope 3 Category 5 Waste', 'Scope 3', 'verified'),
(8, 'US_EGRID', 'waste_food_compost', 'Food Waste Controlled Aerobic Composting', 'waste', 'food_compost', 0.08000, 'kg CO2e / kg', 'US Composting Average', 'EPA Waste Reduction Model (WARM) v15', 'https://www.epa.gov/warm', 2023, 'Scope 3 Category 5 Waste', 'Scope 3', 'verified'),
(9, 'US_EGRID', 'waste_plastic_recycled', 'Plastic Mechanical Recycling Net Credit', 'waste', 'plastic_recycled', -1.20000, 'kg CO2e / kg', 'US Material Recovery Facilities', 'EPA Waste Reduction Model (WARM) v15', 'https://www.epa.gov/warm', 2023, 'Scope 3 Avoided Emissions Credit', 'Scope 3', 'verified'),
(10, 'US_EGRID', 'waste_paper_recycled', 'Paper Pulping Recycling Net Credit', 'waste', 'paper_recycled', -0.85000, 'kg CO2e / kg', 'US Paper Recycling Average', 'EPA Waste Reduction Model (WARM) v15', 'https://www.epa.gov/warm', 2023, 'Scope 3 Avoided Emissions Credit', 'Scope 3', 'verified'),

-- Dataset 2: UK & European Regions (DEFRA / EEA)
(11, 'UK_DEFRA', 'electricity_grid', 'UK National Grid Electricity Factor', 'electricity', 'grid_mix', 0.20705, 'kg CO2e / kWh', 'United Kingdom', 'UK Government GHG Conversion Factors (DESNZ)', 'https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting', 2023, 'Scope 2 Location-Based', 'Scope 2', 'verified'),
(12, 'EU_AVERAGE', 'electricity_grid', 'European Union Average Grid Factor', 'electricity', 'grid_mix', 0.23000, 'kg CO2e / kWh', 'EU-27', 'European Environment Agency (EEA)', 'https://www.eea.europa.eu', 2023, 'Scope 2 Location-Based', 'Scope 2', 'verified'),

-- Dataset 3: India & Emerging Regions (CEA Baseline)
(13, 'INDIA_CEA', 'electricity_grid', 'India National Grid Weighted Average', 'electricity', 'grid_mix', 0.71600, 'kg CO2e / kWh', 'National Grid of India', 'Central Electricity Authority (CEA) Baseline v19', 'https://cea.nic.in', 2023, 'Scope 2 Location-Based', 'Scope 2', 'verified'),

-- Dataset 4: Global Benchmark (IEA)
(14, 'GLOBAL_DEFAULT', 'electricity_grid', 'Global Average Grid Emission Intensity', 'electricity', 'grid_mix', 0.43600, 'kg CO2e / kWh', 'Worldwide Average', 'International Energy Agency (IEA) World Energy Outlook', 'https://www.iea.org', 2023, 'Scope 2 Location-Based', 'Scope 2', 'verified')
ON DUPLICATE KEY UPDATE factor_name=VALUES(factor_name), factor_value=VALUES(factor_value);

-- 4. SEED DEMONSTRATION CAMPUS ACTIVITIES
INSERT INTO campus_activities (id, building_id, activity_category, activity_subtype, activity_quantity, measurement_unit, reporting_start_date, reporting_end_date, additional_details) VALUES
(1, 2, 'electricity', 'grid_mix', 12500.0000, 'kWh', '2026-10-01', '2026-10-31', '{"notes": "Main electrical submeter reading for Engineering Block"}'),
(2, NULL, 'transportation', 'campus_shuttle_diesel', 4500.0000, 'km', '2026-10-01', '2026-10-31', '{"vehicle_category": "campus_shuttle", "fuel_type": "diesel", "vehicle_count": 3}'),
(3, NULL, 'waste', 'food_landfill', 350.0000, 'kg', '2026-10-01', '2026-10-31', '{"disposal_method": "landfill", "food_kg": 350, "plastic_kg": 180, "paper_kg": 220, "general_kg": 600}')
ON DUPLICATE KEY UPDATE activity_quantity=VALUES(activity_quantity);

-- 5. SEED CALCULATION HISTORY
INSERT INTO calculation_history (id, user_id, title, reporting_period, region_code, total_emissions_kg, total_emissions_tonnes, gross_emissions_kg, avoided_emissions_kg, electricity_emissions_kg, transportation_emissions_kg, waste_emissions_kg, highest_contributor_category, highest_contributor_percentage, uncertainty_rating, activity_snapshot) VALUES
(1, 1, 'October 2026 Comprehensive Campus Audit', '2026-10', 'US_EGRID', 10261.00, 10.2610, 10261.00, 0.00, 5212.50, 4005.00, 1043.50, 'Electricity', 50.80, 'Low', '{"electricity_kwh": 12500, "shuttle_km": 4500, "waste_kg": 1350}')
ON DUPLICATE KEY UPDATE title=VALUES(title), total_emissions_kg=VALUES(total_emissions_kg);

-- 6. SEED CALCULATION DETAILS
INSERT INTO calculation_details (id, calculation_id, activity_id, emission_factor_id, activity_quantity, factor_value_used, factor_source_snapshot, calculation_formula, scope_category, result_kg_co2e) VALUES
(1, 1, 1, 1, 12500.0000, 0.41700, 'EPA eGRID 2023 (US Average)', '12500 kWh × 0.417 kg CO2e/kWh', 'Scope 2', 5212.50),
(2, 1, 2, 5, 4500.0000, 0.89000, 'Federal Transit Administration (FTA)', '4500 km × 0.890 kg CO2e/km', 'Scope 1', 4005.00),
(3, 1, 3, 7, 350.0000, 1.15000, 'EPA WARM v15 (Food Landfill)', '350 kg × 1.150 kg CO2e/kg', 'Scope 3', 402.50),
(4, 1, 3, NULL, 180.0000, 0.04000, 'EPA WARM v15 (Plastic Landfill)', '180 kg × 0.040 kg CO2e/kg', 'Scope 3', 7.20),
(5, 1, 3, NULL, 220.0000, 1.28000, 'EPA WARM v15 (Paper Landfill)', '220 kg × 1.280 kg CO2e/kg', 'Scope 3', 281.60),
(6, 1, 3, NULL, 600.0000, 0.58700, 'EPA WARM v15 (Mixed Waste)', '600 kg × 0.587 kg CO2e/kg', 'Scope 3', 352.20)
ON DUPLICATE KEY UPDATE result_kg_co2e=VALUES(result_kg_co2e);

-- 7. SEED AI RECOMMENDATIONS & ACTION TRACKER
INSERT INTO ai_recommendations (id, calculation_id, title, description, category, reason, expected_benefit, implementation_difficulty, priority, status, responsible_department, target_completion_date, estimated_reduction_kg) VALUES
(1, 1, 'Engineering Complex HVAC Variable Speed & Setback Optimization', 'Install variable frequency drives (VFD) and automated unoccupied setback programming across AHUs.', 'Energy Efficiency', 'Audited electricity consumption of 12,500 kWh contributes 50.8% of total campus footprint.', 'Reduces building electricity demand by 18-24%, saving ~1,100 kg CO2e per month.', 'Medium', 'High', 'In Progress', 'Facilities & Energy Management', '2027-03-31', 1100.00),
(2, 1, 'Campus Shuttle Fleet Electrification Phase 1', 'Replace high-utilization diesel campus shuttles with battery-electric vans charged from rooftop solar.', 'Transit Decarbonization', 'Diesel shuttles generate 4,005 kg CO2e (39% of total emissions) across 4,500 monthly km.', 'Avoids up to 68% of transit emissions, saving ~2,745 kg CO2e monthly.', 'High', 'High', 'Planned', 'Campus Transportation Services', '2027-08-15', 2745.00),
(3, 1, 'Dining Hall Organics Aerobic Composting Program', 'Implement source-separated organics collection in Cafeteria and campus residences with on-site composting.', 'Waste Diversion', 'Landfilled food waste produces 402.5 kg CO2e due to anaerobic methane generation.', 'Diverts 350 kg of organic waste, reducing food emissions by 93% to ~28 kg CO2e.', 'Low', 'Medium', 'Planned', 'Dining Services & Auxiliary Operations', '2027-01-31', 374.50),
(4, 1, 'High-Precision Submetering & Occupant Energy Dashboards', 'Deploy smart IoT submeters per floor in academic blocks and display real-time energy intensity in building lobbies.', 'Behavioral & IoT', 'Lack of granular submetering prevents automated peak-load shaving.', 'Achieves 6-10% immediate behavioral electricity reduction across monitored facilities.', 'Low', 'Medium', 'Completed', 'Campus IT & Smart Grid Operations', '2026-10-15', 520.00)
ON DUPLICATE KEY UPDATE title=VALUES(title), status=VALUES(status);

-- 8. SEED RECOMMENDATION SOURCES
INSERT INTO recommendation_sources (id, recommendation_id, source_title, source_url, publisher, reference_details, verification_status) VALUES
(1, 1, 'ASHRAE Standard 90.1-2022', 'https://www.ashrae.org/technical-resources/standards-and-guidelines', 'ASHRAE', 'Section 6.5.3: Air System Design and Control; Section 6.4.3: Controls', 'standard'),
(2, 1, 'Labs21 Environmental Performance Criteria', 'https://www.i2sl.org', 'I2SL / US DOE', 'HVAC energy conservation measures for academic lab ventilation', 'peer_reviewed'),
(3, 2, 'FTA Zero-Emission Fleet Transition Toolkit', 'https://www.transit.dot.gov/funding/grants/zero-emission-fleet-transition-toolkit', 'Federal Transit Administration', 'Life-cycle assessment and charging infrastructure deployment guide', 'verified'),
(4, 3, 'EPA Waste Reduction Model (WARM) v15', 'https://www.epa.gov/warm', 'US Environmental Protection Agency', 'Organics composting GHG accounting factors and net emission avoidance credits', 'verified'),
(5, 4, 'ISO 50001:2018 Energy Management Systems', 'https://www.iso.org/standard/66221.html', 'International Organization for Standardization', 'Clause 6.3: Energy review, baseline, and energy performance indicators', 'standard')
ON DUPLICATE KEY UPDATE source_title=VALUES(source_title);

-- 9. SEED SCENARIOS
INSERT INTO scenarios (id, scenario_name, description, baseline_calculation_id, user_id, adjustments, estimated_cost_usd, payback_years) VALUES
('scen-elec-1', 'Scenario A: Aggressive Electricity Decarbonization', 'HVAC setback scheduling, LED fixtures, and 50kW solar PV installation.', 1, 1, '{"electricity_percent": 30, "transport_percent": 0, "food_waste_percent": 0, "plastic_waste_percent": 0, "paper_waste_percent": 0}', 35000.00, 3.80),
('scen-trans-1', 'Scenario B: Clean Campus Fleet Electrification', 'Shift 2 campus diesel shuttles to electric, schedule carpooling incentives.', 1, 1, '{"electricity_percent": 0, "transport_percent": 45, "food_waste_percent": 0, "plastic_waste_percent": 0, "paper_waste_percent": 0}', 62000.00, 5.20),
('scen-waste-1', 'Scenario C: Zero-Waste Circular Campus', 'Cafeteria composting program, plastic ban, campus paper recycling program.', 1, 1, '{"electricity_percent": 0, "transport_percent": 0, "food_waste_percent": 80, "plastic_waste_percent": 70, "paper_waste_percent": 60}', 12000.00, 1.40),
('scen-master-1', 'Scenario D: Combined Sustainability Masterplan', 'Comprehensive institution-wide package integrating electricity, transit and waste.', 1, 1, '{"electricity_percent": 25, "transport_percent": 30, "food_waste_percent": 60, "plastic_waste_percent": 50, "paper_waste_percent": 50}', 85000.00, 4.20)
ON DUPLICATE KEY UPDATE scenario_name=VALUES(scenario_name);

-- 10. SEED SCENARIO RESULTS
INSERT INTO scenario_results (id, scenario_id, simulated_electricity_kwh, simulated_transport_km, simulated_waste_kg, baseline_emissions_kg, simulated_emissions_kg, estimated_carbon_savings_kg, percentage_reduction, breakdown_json) VALUES
(1, 'scen-elec-1', 8750.00, 4500.00, 1350.00, 10261.00, 8697.25, 1563.75, 15.24, '{"electricity_kg": 3648.75, "transport_kg": 4005.00, "waste_kg": 1043.50}'),
(2, 'scen-trans-1', 12500.00, 2475.00, 1350.00, 10261.00, 8458.75, 1802.25, 17.56, '{"electricity_kg": 5212.50, "transport_kg": 2202.75, "waste_kg": 1043.50}'),
(3, 'scen-waste-1', 12500.00, 4500.00, 520.00, 10261.00, 9692.60, 568.40, 5.54, '{"electricity_kg": 5212.50, "transport_kg": 4005.00, "waste_kg": 475.10}'),
(4, 'scen-master-1', 9375.00, 3150.00, 675.00, 10261.00, 7258.85, 3002.15, 29.26, '{"electricity_kg": 3909.38, "transport_kg": 2803.50, "waste_kg": 545.97}')
ON DUPLICATE KEY UPDATE simulated_emissions_kg=VALUES(simulated_emissions_kg);

-- 11. SEED SUSTAINABILITY TARGETS
INSERT INTO sustainability_targets (id, target_description, baseline_emissions_kg, target_reduction_percentage, target_emissions_kg, start_date, deadline, current_progress_percentage, status) VALUES
(1, '2030 Campus Climate Commitment: 30% Net GHG Reduction', 10261.00, 30.00, 7182.70, '2026-01-01', '2030-12-31', 42.50, 'on_track'),
(2, 'Rooftop Solar Integration Target (500 kW Total Generation)', 15000.00, 25.00, 11250.00, '2026-01-01', '2028-06-30', 65.00, 'on_track'),
(3, 'Zero Organic Food Waste to Landfill Initiative', 402.50, 90.00, 40.25, '2026-06-01', '2027-12-31', 28.00, 'behind')
ON DUPLICATE KEY UPDATE target_description=VALUES(target_description);

-- 12. SEED ANOMALY ALERTS WITH AI HYPOTHESIS
INSERT INTO anomaly_alerts (id, building_id, activity_category, previous_consumption, current_consumption, percentage_change, severity, detection_method, alert_description, ai_hypothesis, status) VALUES
(1, 2, 'electricity', 9800.00, 12500.00, 27.55, 'high', 'Statistical Baseline Deviation (>20%)', 'Unusual weekend heating load detected on Engineering Block HVAC circuit #3.', 'Hypothesis: Automated economizer dampers may be stuck open during off-hours, or research chiller scheduling override remained active over the weekend. Requires physical inspection of BAS schedule.', 'active'),
(2, 8, 'waste', 220.00, 350.00, 59.09, 'medium', 'Historical Volume Jump', 'Sudden surge in cafeteria post-consumer organic waste during exam week.', 'Hypothesis: Temporary catering event disposals combined with extended operating hours. Recommended intervention: Deploy source-separated compost carts at cafeteria exit doors.', 'acknowledged')
ON DUPLICATE KEY UPDATE alert_description=VALUES(alert_description);

-- 13. SEED SUSTAINABILITY SCORES
INSERT INTO sustainability_scores (id, building_id, green_score, scoring_period, scoring_details) VALUES
(1, 1, 84.50, '2026-Q3', '{"energy_efficiency": 88, "renewables": 85, "waste_diversion": 80}'),
(2, 2, 71.20, '2026-Q3', '{"energy_efficiency": 65, "renewables": 78, "waste_diversion": 70}'),
(3, 3, 89.00, '2026-Q3', '{"energy_efficiency": 92, "renewables": 88, "waste_diversion": 87}'),
(4, 9, 87.30, '2026-Q3', '{"energy_efficiency": 89, "renewables": 90, "waste_diversion": 83}')
ON DUPLICATE KEY UPDATE green_score=VALUES(green_score);
