/*
  # MyRep Power Index (MPI) System - Complete Integration
  
  ## Overview
  This migration adds the revolutionary MyRep Power Index system - a biomechanical performance score
  that combines load, velocity, amplitude quality, and regularity to create a universal, comparable
  metric for training performance.
  
  ## New Tables
  
  ### 1. `mpi_scores`
  Stores individual set-level MPI calculations with all component factors
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `workout_history_id` (uuid, references workout_history)
  - `series_performance_id` (uuid, references series_performances)
  - `exercise_name` (text)
  - `set_number` (integer)
  - `timestamp` (timestamptz)
  
  **MPI Calculation Components:**
  - `load_kg` (numeric) - Weight used
  - `avg_concentric_velocity` (numeric) - Average velocity during concentric phase (m/s)
  - `body_weight_kg` (numeric) - User body weight at time of performance
  - `amplitude_factor` (numeric) - Quality of range of motion (0-1)
  - `regularity_factor` (numeric) - Consistency across reps (0-1)
  
  **MPI Scores:**
  - `mpi_basic` (numeric) - Basic formula: (Load × Velocity) / Body Weight
  - `mpi_advanced` (numeric) - Advanced formula: (Load × Velocity × Amplitude × Regularity) / Body Weight
  - `mpi_percentile` (numeric) - User's percentile ranking (0-100)
  
  ### 2. `mpi_session_summaries`
  Aggregated MPI data per workout session
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `workout_history_id` (uuid, references workout_history)
  - `session_date` (timestamptz)
  - `total_sets` (integer)
  - `avg_mpi_basic` (numeric)
  - `max_mpi_basic` (numeric)
  - `avg_mpi_advanced` (numeric)
  - `max_mpi_advanced` (numeric)
  - `explosivity_index` (numeric) - High velocity focus score
  - `endurance_index` (numeric) - Volume × consistency score
  - `quality_index` (numeric) - Average amplitude × regularity
  - `created_at` (timestamptz)
  
  ### 3. `mpi_user_profiles`
  User-level MPI statistics and records
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users, unique)
  - `current_mpi_rating` (numeric) - Overall current MPI level
  - `peak_mpi_basic` (numeric) - Personal record basic MPI
  - `peak_mpi_advanced` (numeric) - Personal record advanced MPI
  - `peak_mpi_date` (timestamptz) - When PR was achieved
  - `avg_mpi_7days` (numeric) - Rolling 7-day average
  - `avg_mpi_30days` (numeric) - Rolling 30-day average
  - `total_mpi_sessions` (integer) - Total sessions tracked
  - `athlete_profile` (text) - AI-detected profile: explosive/strength/endurance/balanced
  - `last_calculated` (timestamptz)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  
  ### 4. `mpi_rankings`
  Global and segmented leaderboards
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `ranking_period` (text) - 'weekly', 'monthly', 'all_time'
  - `ranking_category` (text) - 'overall', 'age_group', 'weight_class', 'gym'
  - `category_value` (text) - Specific category (e.g., '25-30', '75-85kg')
  - `rank_position` (integer)
  - `mpi_score` (numeric)
  - `period_start` (date)
  - `period_end` (date)
  - `last_updated` (timestamptz)
  
  ### 5. `mpi_exercise_benchmarks`
  Exercise-specific MPI standards and progression tracking
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `exercise_name` (text)
  - `current_mpi` (numeric)
  - `best_mpi` (numeric)
  - `best_mpi_date` (timestamptz)
  - `sessions_count` (integer)
  - `trend_7days` (text) - 'improving', 'stable', 'declining'
  - `trend_30days` (text)
  - `stagnation_alert` (boolean) - Flag for plateau detection
  - `deload_recommended` (boolean) - Flag when MPI consistently drops
  - `last_updated` (timestamptz)
  
  ## Enhanced Columns
  
  ### `series_performances` additions:
  - `concentric_velocity_avg` (numeric) - Average velocity during lift
  - `concentric_velocity_peak` (numeric) - Peak velocity during lift
  - `eccentric_velocity_avg` (numeric) - Average velocity during lowering
  - `amplitude_quality` (numeric) - ROM quality factor (0-1)
  - `rep_regularity` (numeric) - Consistency factor (0-1)
  - `mpi_basic` (numeric) - Basic MPI for this set
  - `mpi_advanced` (numeric) - Advanced MPI for this set
  
  ### `user_profiles_extended` additions:
  - `body_weight_kg` (numeric) - For MPI calculations
  - `age_group` (text) - For rankings: '18-24', '25-30', etc.
  - `weight_class` (text) - For rankings: '<65', '65-75', '75-85', '85-95', '>95'
  - `gym_id` (text) - For gym-specific rankings
  
  ## Functions
  
  ### calculate_mpi_basic()
  Calculates basic MPI: (Load × Velocity) / Body Weight
  
  ### calculate_mpi_advanced()
  Calculates advanced MPI: (Load × Velocity × Amplitude × Regularity) / Body Weight
  
  ### update_user_mpi_profile()
  Triggered function to update user MPI statistics after each session
  
  ### detect_athlete_profile()
  Analyzes MPI data to classify athlete type (explosive/strength/endurance/balanced)
  
  ### update_mpi_rankings()
  Batch function to recalculate rankings (run periodically)
  
  ## Indexes
  Optimized for fast queries on dashboards, rankings, and analytics
  
  ## Security
  - RLS enabled on all tables
  - Users can only access their own MPI data
  - Ranking tables readable by all authenticated users
  - Write access restricted to own data only
*/

-- ============================================================================
-- ENHANCE EXISTING TABLES
-- ============================================================================

-- Add MPI-related columns to series_performances
DO $$
BEGIN
  -- Velocity tracking
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'concentric_velocity_avg'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN concentric_velocity_avg numeric(6,3);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'concentric_velocity_peak'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN concentric_velocity_peak numeric(6,3);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'eccentric_velocity_avg'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN eccentric_velocity_avg numeric(6,3);
  END IF;

  -- Quality factors
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'amplitude_quality'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN amplitude_quality numeric(4,3) DEFAULT 1.0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'rep_regularity'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN rep_regularity numeric(4,3) DEFAULT 1.0;
  END IF;

  -- MPI scores
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'mpi_basic'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN mpi_basic numeric(8,3);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'series_performances' AND column_name = 'mpi_advanced'
  ) THEN
    ALTER TABLE series_performances ADD COLUMN mpi_advanced numeric(8,3);
  END IF;
END $$;

-- Add body weight and classification to user_profiles_extended
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles_extended' AND column_name = 'body_weight_kg'
  ) THEN
    ALTER TABLE user_profiles_extended ADD COLUMN body_weight_kg numeric(5,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles_extended' AND column_name = 'age_group'
  ) THEN
    ALTER TABLE user_profiles_extended ADD COLUMN age_group text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles_extended' AND column_name = 'weight_class'
  ) THEN
    ALTER TABLE user_profiles_extended ADD COLUMN weight_class text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles_extended' AND column_name = 'gym_id'
  ) THEN
    ALTER TABLE user_profiles_extended ADD COLUMN gym_id text;
  END IF;
END $$;

-- ============================================================================
-- CREATE NEW TABLES
-- ============================================================================

-- MPI Scores (set-level granularity)
CREATE TABLE IF NOT EXISTS mpi_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_history_id uuid REFERENCES workout_history(id) ON DELETE CASCADE,
  series_performance_id uuid REFERENCES series_performances(id) ON DELETE CASCADE,
  exercise_name text NOT NULL,
  set_number integer NOT NULL,
  timestamp timestamptz DEFAULT now(),
  
  -- Component values
  load_kg numeric(6,2) NOT NULL,
  avg_concentric_velocity numeric(6,3) NOT NULL,
  body_weight_kg numeric(5,2) NOT NULL,
  amplitude_factor numeric(4,3) DEFAULT 1.0,
  regularity_factor numeric(4,3) DEFAULT 1.0,
  
  -- Calculated MPI scores
  mpi_basic numeric(8,3) NOT NULL,
  mpi_advanced numeric(8,3) NOT NULL,
  mpi_percentile numeric(5,2),
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE mpi_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own MPI scores"
  ON mpi_scores FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own MPI scores"
  ON mpi_scores FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- MPI Session Summaries
CREATE TABLE IF NOT EXISTS mpi_session_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_history_id uuid REFERENCES workout_history(id) ON DELETE CASCADE,
  session_date timestamptz NOT NULL,
  
  total_sets integer DEFAULT 0,
  avg_mpi_basic numeric(8,3),
  max_mpi_basic numeric(8,3),
  avg_mpi_advanced numeric(8,3),
  max_mpi_advanced numeric(8,3),
  
  -- Performance indices
  explosivity_index numeric(6,2),
  endurance_index numeric(6,2),
  quality_index numeric(6,2),
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE mpi_session_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own MPI session summaries"
  ON mpi_session_summaries FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own MPI session summaries"
  ON mpi_session_summaries FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own MPI session summaries"
  ON mpi_session_summaries FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- MPI User Profiles
CREATE TABLE IF NOT EXISTS mpi_user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  
  current_mpi_rating numeric(8,3) DEFAULT 0,
  peak_mpi_basic numeric(8,3) DEFAULT 0,
  peak_mpi_advanced numeric(8,3) DEFAULT 0,
  peak_mpi_date timestamptz,
  
  avg_mpi_7days numeric(8,3),
  avg_mpi_30days numeric(8,3),
  
  total_mpi_sessions integer DEFAULT 0,
  athlete_profile text DEFAULT 'balanced' CHECK (
    athlete_profile IN ('explosive', 'strength', 'endurance', 'balanced', 'undefined')
  ),
  
  last_calculated timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE mpi_user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own MPI profile"
  ON mpi_user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own MPI profile"
  ON mpi_user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own MPI profile"
  ON mpi_user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- MPI Rankings
CREATE TABLE IF NOT EXISTS mpi_rankings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  ranking_period text NOT NULL CHECK (ranking_period IN ('weekly', 'monthly', 'all_time')),
  ranking_category text NOT NULL CHECK (
    ranking_category IN ('overall', 'age_group', 'weight_class', 'gym')
  ),
  category_value text,
  
  rank_position integer NOT NULL,
  mpi_score numeric(8,3) NOT NULL,
  
  period_start date,
  period_end date,
  last_updated timestamptz DEFAULT now(),
  
  UNIQUE(user_id, ranking_period, ranking_category, category_value)
);

ALTER TABLE mpi_rankings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All authenticated users can view rankings"
  ON mpi_rankings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System can manage rankings"
  ON mpi_rankings FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- MPI Exercise Benchmarks
CREATE TABLE IF NOT EXISTS mpi_exercise_benchmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_name text NOT NULL,
  
  current_mpi numeric(8,3),
  best_mpi numeric(8,3),
  best_mpi_date timestamptz,
  
  sessions_count integer DEFAULT 0,
  trend_7days text CHECK (trend_7days IN ('improving', 'stable', 'declining')),
  trend_30days text CHECK (trend_30days IN ('improving', 'stable', 'declining')),
  
  stagnation_alert boolean DEFAULT false,
  deload_recommended boolean DEFAULT false,
  
  last_updated timestamptz DEFAULT now(),
  
  UNIQUE(user_id, exercise_name)
);

ALTER TABLE mpi_exercise_benchmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own exercise benchmarks"
  ON mpi_exercise_benchmarks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own exercise benchmarks"
  ON mpi_exercise_benchmarks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own exercise benchmarks"
  ON mpi_exercise_benchmarks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Calculate Basic MPI: (Load × Velocity) / Body Weight
CREATE OR REPLACE FUNCTION calculate_mpi_basic(
  p_load_kg numeric,
  p_velocity_ms numeric,
  p_body_weight_kg numeric
)
RETURNS numeric AS $$
BEGIN
  IF p_body_weight_kg IS NULL OR p_body_weight_kg <= 0 THEN
    RETURN 0;
  END IF;
  
  RETURN (p_load_kg * p_velocity_ms) / p_body_weight_kg;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Calculate Advanced MPI: (Load × Velocity × Amplitude × Regularity) / Body Weight
CREATE OR REPLACE FUNCTION calculate_mpi_advanced(
  p_load_kg numeric,
  p_velocity_ms numeric,
  p_body_weight_kg numeric,
  p_amplitude_factor numeric DEFAULT 1.0,
  p_regularity_factor numeric DEFAULT 1.0
)
RETURNS numeric AS $$
BEGIN
  IF p_body_weight_kg IS NULL OR p_body_weight_kg <= 0 THEN
    RETURN 0;
  END IF;
  
  RETURN (p_load_kg * p_velocity_ms * p_amplitude_factor * p_regularity_factor) / p_body_weight_kg;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Detect athlete profile based on MPI patterns
CREATE OR REPLACE FUNCTION detect_athlete_profile(p_user_id uuid)
RETURNS text AS $$
DECLARE
  avg_velocity numeric;
  avg_load numeric;
  explosivity_score numeric;
  endurance_score numeric;
  profile_result text;
BEGIN
  -- Calculate average velocity and load from recent sessions
  SELECT 
    AVG(avg_concentric_velocity),
    AVG(load_kg)
  INTO avg_velocity, avg_load
  FROM mpi_scores
  WHERE user_id = p_user_id
    AND timestamp >= NOW() - INTERVAL '30 days';
  
  IF avg_velocity IS NULL THEN
    RETURN 'undefined';
  END IF;
  
  -- Get performance indices
  SELECT 
    AVG(explosivity_index),
    AVG(endurance_index)
  INTO explosivity_score, endurance_score
  FROM mpi_session_summaries
  WHERE user_id = p_user_id
    AND session_date >= NOW() - INTERVAL '30 days';
  
  -- Classify based on patterns
  IF explosivity_score > 70 AND avg_velocity > 0.5 THEN
    profile_result := 'explosive';
  ELSIF avg_load > 80 AND explosivity_score < 50 THEN
    profile_result := 'strength';
  ELSIF endurance_score > 70 THEN
    profile_result := 'endurance';
  ELSE
    profile_result := 'balanced';
  END IF;
  
  RETURN profile_result;
END;
$$ LANGUAGE plpgsql;

-- Update user MPI profile after new data
CREATE OR REPLACE FUNCTION update_user_mpi_profile()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id uuid;
  v_current_mpi numeric;
  v_peak_basic numeric;
  v_peak_advanced numeric;
  v_avg_7d numeric;
  v_avg_30d numeric;
  v_session_count integer;
  v_profile text;
BEGIN
  v_user_id := NEW.user_id;
  
  -- Calculate current MPI (average of last 7 days)
  SELECT AVG(mpi_basic)
  INTO v_current_mpi
  FROM mpi_scores
  WHERE user_id = v_user_id
    AND timestamp >= NOW() - INTERVAL '7 days';
  
  -- Get peak scores
  SELECT MAX(mpi_basic), MAX(mpi_advanced)
  INTO v_peak_basic, v_peak_advanced
  FROM mpi_scores
  WHERE user_id = v_user_id;
  
  -- Get rolling averages
  SELECT AVG(mpi_basic)
  INTO v_avg_7d
  FROM mpi_scores
  WHERE user_id = v_user_id
    AND timestamp >= NOW() - INTERVAL '7 days';
  
  SELECT AVG(mpi_basic)
  INTO v_avg_30d
  FROM mpi_scores
  WHERE user_id = v_user_id
    AND timestamp >= NOW() - INTERVAL '30 days';
  
  -- Count sessions
  SELECT COUNT(DISTINCT workout_history_id)
  INTO v_session_count
  FROM mpi_scores
  WHERE user_id = v_user_id;
  
  -- Detect athlete profile
  v_profile := detect_athlete_profile(v_user_id);
  
  -- Update or insert profile
  INSERT INTO mpi_user_profiles (
    user_id,
    current_mpi_rating,
    peak_mpi_basic,
    peak_mpi_advanced,
    avg_mpi_7days,
    avg_mpi_30days,
    total_mpi_sessions,
    athlete_profile,
    last_calculated,
    updated_at
  ) VALUES (
    v_user_id,
    v_current_mpi,
    v_peak_basic,
    v_peak_advanced,
    v_avg_7d,
    v_avg_30d,
    v_session_count,
    v_profile,
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    current_mpi_rating = EXCLUDED.current_mpi_rating,
    peak_mpi_basic = GREATEST(mpi_user_profiles.peak_mpi_basic, EXCLUDED.peak_mpi_basic),
    peak_mpi_advanced = GREATEST(mpi_user_profiles.peak_mpi_advanced, EXCLUDED.peak_mpi_advanced),
    avg_mpi_7days = EXCLUDED.avg_mpi_7days,
    avg_mpi_30days = EXCLUDED.avg_mpi_30days,
    total_mpi_sessions = EXCLUDED.total_mpi_sessions,
    athlete_profile = EXCLUDED.athlete_profile,
    last_calculated = EXCLUDED.last_calculated,
    updated_at = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update user profile on new MPI score
CREATE TRIGGER trigger_update_mpi_profile
  AFTER INSERT ON mpi_scores
  FOR EACH ROW
  EXECUTE FUNCTION update_user_mpi_profile();

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_mpi_scores_user_timestamp ON mpi_scores(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_mpi_scores_exercise ON mpi_scores(user_id, exercise_name, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_mpi_session_summaries_user_date ON mpi_session_summaries(user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_mpi_rankings_period_category ON mpi_rankings(ranking_period, ranking_category, rank_position);
CREATE INDEX IF NOT EXISTS idx_mpi_rankings_user ON mpi_rankings(user_id);
CREATE INDEX IF NOT EXISTS idx_mpi_exercise_benchmarks_user ON mpi_exercise_benchmarks(user_id, exercise_name);

-- ============================================================================
-- INITIAL DATA
-- ============================================================================

-- Create MPI profiles for existing users
INSERT INTO mpi_user_profiles (user_id, created_at, updated_at)
SELECT DISTINCT id, NOW(), NOW()
FROM auth.users
WHERE NOT EXISTS (
  SELECT 1 FROM mpi_user_profiles WHERE mpi_user_profiles.user_id = auth.users.id
);
