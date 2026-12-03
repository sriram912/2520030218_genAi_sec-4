-- ============================================================================
-- GREENCAMPUS SUSTAINABILITY INTELLIGENCE PLATFORM
-- DATABASE SCHEMA: MySQL 8.0 DDL (Enterprise 3NF)
-- Database: greencampus_db
-- ============================================================================

CREATE DATABASE IF NOT EXISTS greencampus_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE greencampus_db;

-- 1. USERS & ACCESS CONTROL
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'facility_manager', 'sustainability_officer', 'viewer') DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. CAMPUS BUILDINGS
CREATE TABLE IF NOT EXISTS campus_buildings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  type ENUM('academic', 'laboratory', 'recreational', 'administrative', 'residential', 'dining') NOT NULL,
  occupants INT DEFAULT 500,
  area_sqft DECIMAL(12,2) DEFAULT 45000.00,
  floors INT DEFAULT 3,
  solar_panels INT DEFAULT 0,
  sustainability_score DECIMAL(5,2) DEFAULT 75.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_buildings_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. REGION-AWARE EMISSION FACTORS (EPA, DEFRA, CEA, EEA)
CREATE TABLE IF NOT EXISTS emission_factors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  region_code VARCHAR(30) DEFAULT 'US_EGRID',
  factor_key VARCHAR(100) NOT NULL,
  factor_name VARCHAR(150) NOT NULL,
  activity_category ENUM('electricity', 'transportation', 'waste') NOT NULL,
  activity_subtype VARCHAR(100) NOT NULL,
  factor_value DECIMAL(10,5) NOT NULL,
  measurement_unit VARCHAR(50) NOT NULL,
  geographic_applicability VARCHAR(100) DEFAULT 'US eGRID / National',
  source_name VARCHAR(150) NOT NULL,
  source_url VARCHAR(255) NULL,
  publication_year INT DEFAULT 2023,
  reporting_boundary VARCHAR(100) DEFAULT 'Scope 2 Location-Based',
  scope_category ENUM('Scope 1', 'Scope 2', 'Scope 3') DEFAULT 'Scope 2',
  verification_status ENUM('verified', 'estimated', 'demonstration') DEFAULT 'verified',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_region_factor (region_code, factor_key),
  INDEX idx_factors_region (region_code, activity_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. CAMPUS ACTIVITIES (Raw inputs: electricity, transport, waste)
CREATE TABLE IF NOT EXISTS campus_activities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NULL,
  activity_category ENUM('electricity', 'transportation', 'waste') NOT NULL,
  activity_subtype VARCHAR(100) NOT NULL,
  activity_quantity DECIMAL(14,4) NOT NULL,
  measurement_unit VARCHAR(30) NOT NULL,
  reporting_start_date DATE NOT NULL,
  reporting_end_date DATE NOT NULL,
  additional_details JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (building_id) REFERENCES campus_buildings(id) ON DELETE SET NULL,
  INDEX idx_activities_category (activity_category),
  INDEX idx_activities_building (building_id),
  INDEX idx_activities_dates (reporting_start_date, reporting_end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. CALCULATION HISTORY (Audited calculation headers with gross & net separation)
CREATE TABLE IF NOT EXISTS calculation_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  title VARCHAR(200) NOT NULL,
  reporting_period VARCHAR(50) NOT NULL,
  region_code VARCHAR(30) DEFAULT 'US_EGRID',
  total_emissions_kg DECIMAL(14,2) NOT NULL,
  total_emissions_tonnes DECIMAL(10,4) NOT NULL,
  gross_emissions_kg DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  avoided_emissions_kg DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  electricity_emissions_kg DECIMAL(14,2) NOT NULL,
  transportation_emissions_kg DECIMAL(14,2) NOT NULL,
  waste_emissions_kg DECIMAL(14,2) NOT NULL,
  highest_contributor_category VARCHAR(50) NOT NULL,
  highest_contributor_percentage DECIMAL(5,2) NOT NULL,
  uncertainty_rating ENUM('Low', 'Moderate', 'High') DEFAULT 'Low',
  activity_snapshot JSON NULL,
  calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_calcs_period (reporting_period),
  INDEX idx_calcs_created (calculated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. CALCULATION DETAILS (Itemized mathematical proof per activity stream with locked factors)
CREATE TABLE IF NOT EXISTS calculation_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  calculation_id INT NOT NULL,
  activity_id INT NULL,
  emission_factor_id INT NULL,
  activity_quantity DECIMAL(14,4) NOT NULL,
  factor_value_used DECIMAL(10,5) NOT NULL,
  factor_source_snapshot VARCHAR(200) NOT NULL DEFAULT 'EPA eGRID 2023',
  calculation_formula VARCHAR(255) NOT NULL,
  scope_category ENUM('Scope 1', 'Scope 2', 'Scope 3') DEFAULT 'Scope 2',
  result_kg_co2e DECIMAL(14,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (calculation_id) REFERENCES calculation_history(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_id) REFERENCES campus_activities(id) ON DELETE SET NULL,
  FOREIGN KEY (emission_factor_id) REFERENCES emission_factors(id) ON DELETE SET NULL,
  INDEX idx_calc_details_calc (calculation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. AI RECOMMENDATIONS & SUSTAINABILITY ACTION TRACKER
CREATE TABLE IF NOT EXISTS ai_recommendations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  calculation_id INT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(100) DEFAULT 'Energy Efficiency',
  reason TEXT NULL,
  expected_benefit TEXT NOT NULL,
  implementation_difficulty ENUM('Low', 'Medium', 'High') DEFAULT 'Medium',
  priority ENUM('High', 'Medium', 'Low') DEFAULT 'High',
  status ENUM('Planned', 'In Progress', 'Completed') DEFAULT 'Planned',
  responsible_department VARCHAR(100) DEFAULT 'Facilities & Energy Management',
  target_completion_date DATE NULL,
  estimated_reduction_kg DECIMAL(14,2) DEFAULT 0.00,
  actual_measured_reduction_kg DECIMAL(14,2) NULL,
  generated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (calculation_id) REFERENCES calculation_history(id) ON DELETE SET NULL,
  INDEX idx_recs_status (status),
  INDEX idx_recs_priority (priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. RECOMMENDATION SOURCES (Verified literature citations)
CREATE TABLE IF NOT EXISTS recommendation_sources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recommendation_id INT NOT NULL,
  source_title VARCHAR(255) NOT NULL,
  source_url VARCHAR(255) NULL,
  publisher VARCHAR(150) NULL,
  reference_details TEXT NULL,
  verification_status ENUM('verified', 'peer_reviewed', 'standard') DEFAULT 'verified',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recommendation_id) REFERENCES ai_recommendations(id) ON DELETE CASCADE,
  INDEX idx_sources_rec (recommendation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. SCENARIOS (What-If simulation experiments)
CREATE TABLE IF NOT EXISTS scenarios (
  id VARCHAR(100) PRIMARY KEY,
  scenario_name VARCHAR(200) NOT NULL,
  description TEXT NULL,
  baseline_calculation_id INT NULL,
  user_id INT NULL,
  adjustments JSON NOT NULL,
  estimated_cost_usd DECIMAL(12,2) DEFAULT 0.00,
  payback_years DECIMAL(6,2) DEFAULT 0.00,
  created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (baseline_calculation_id) REFERENCES calculation_history(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. SCENARIO RESULTS (Deterministic simulation outcomes)
CREATE TABLE IF NOT EXISTS scenario_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scenario_id VARCHAR(100) NOT NULL,
  simulated_electricity_kwh DECIMAL(14,2) NOT NULL,
  simulated_transport_km DECIMAL(14,2) NOT NULL,
  simulated_waste_kg DECIMAL(14,2) NOT NULL,
  baseline_emissions_kg DECIMAL(14,2) NOT NULL,
  simulated_emissions_kg DECIMAL(14,2) NOT NULL,
  estimated_carbon_savings_kg DECIMAL(14,2) NOT NULL,
  percentage_reduction DECIMAL(6,2) NOT NULL,
  breakdown_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE,
  INDEX idx_scenario_results_scen (scenario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. SUSTAINABILITY TARGETS (Climate commitment milestones)
CREATE TABLE IF NOT EXISTS sustainability_targets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  target_description VARCHAR(255) NOT NULL,
  baseline_emissions_kg DECIMAL(14,2) NOT NULL,
  target_reduction_percentage DECIMAL(5,2) NOT NULL,
  target_emissions_kg DECIMAL(14,2) NOT NULL,
  start_date DATE NOT NULL,
  deadline DATE NOT NULL,
  current_progress_percentage DECIMAL(5,2) DEFAULT 0.00,
  status ENUM('on_track', 'behind', 'achieved') DEFAULT 'on_track',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. SMART ENERGY ANOMALY ALERTS
CREATE TABLE IF NOT EXISTS anomaly_alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NULL,
  activity_category ENUM('electricity', 'transportation', 'waste') NOT NULL,
  previous_consumption DECIMAL(14,2) NOT NULL,
  current_consumption DECIMAL(14,2) NOT NULL,
  percentage_change DECIMAL(6,2) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
  detection_method VARCHAR(100) DEFAULT 'Historical Statistical Deviation',
  alert_description VARCHAR(255) NOT NULL,
  ai_hypothesis TEXT NULL,
  status ENUM('active', 'acknowledged', 'resolved') DEFAULT 'active',
  created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  FOREIGN KEY (building_id) REFERENCES campus_buildings(id) ON DELETE SET NULL,
  INDEX idx_alerts_building (building_id),
  INDEX idx_alerts_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. SUSTAINABILITY SCORES (Campus facilities green index)
CREATE TABLE IF NOT EXISTS sustainability_scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NOT NULL,
  green_score DECIMAL(5,2) NOT NULL,
  scoring_period VARCHAR(50) NOT NULL,
  scoring_details JSON NULL,
  created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (building_id) REFERENCES campus_buildings(id) ON DELETE CASCADE,
  INDEX idx_scores_building (building_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
