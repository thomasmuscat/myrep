/*
  # Add Subscription Tiers and Enhanced Performance Tracking

  1. New Tables
    - `subscription_tiers`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `tier_level` (text) - 'basic', 'intermediate', 'premium'
      - `started_at` (timestamptz)
      - `expires_at` (timestamptz, nullable)
      - `is_active` (boolean, default true)
      - `created_at` (timestamptz)

  2. Enhanced Tables
    - Add columns to `exercise_logs` for tracking amplitude and real-time data
    - Add `amplitude_percentage` (numeric array) - Range of motion for each rep
    - Add `execution_time` (numeric array) - Time taken for each rep in seconds
    - Add `ai_adjustments` (jsonb) - Store AI recommendations made during workout
    
    - Add columns to `workout_sessions` for AI coaching data
    - Add `ai_coaching_notes` (jsonb) - Store AI notes and adjustments during session
    - Add `performance_score` (numeric) - Overall performance score (0-100)
    - Add `ai_summary` (text) - AI-generated session summary

  3. New Table for Performance Analytics
    - `performance_metrics`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `exercise_name` (text)
      - `metric_date` (date)
      - `avg_weight` (numeric)
      - `max_weight` (numeric)
      - `total_volume` (numeric) - sets × reps × weight
      - `avg_reps` (numeric)
      - `avg_amplitude` (numeric)
      - `performance_trend` (text) - 'improving', 'stable', 'declining'
      - `created_at` (timestamptz)

  4. Security
    - Enable RLS on all new tables
    - Add policies for authenticated users to manage their own data
*/

-- Create subscription_tiers table
CREATE TABLE IF NOT EXISTS subscription_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tier_level text NOT NULL DEFAULT 'basic',
  started_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_tier_level CHECK (tier_level IN ('basic', 'intermediate', 'premium'))
);

ALTER TABLE subscription_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscription"
  ON subscription_tiers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscription"
  ON subscription_tiers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own subscription"
  ON subscription_tiers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add columns to exercise_logs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'exercise_logs' AND column_name = 'amplitude_percentage'
  ) THEN
    ALTER TABLE exercise_logs ADD COLUMN amplitude_percentage numeric[] DEFAULT '{}';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'exercise_logs' AND column_name = 'execution_time'
  ) THEN
    ALTER TABLE exercise_logs ADD COLUMN execution_time numeric[] DEFAULT '{}';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'exercise_logs' AND column_name = 'ai_adjustments'
  ) THEN
    ALTER TABLE exercise_logs ADD COLUMN ai_adjustments jsonb DEFAULT '{}';
  END IF;
END $$;

-- Add columns to workout_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workout_sessions' AND column_name = 'ai_coaching_notes'
  ) THEN
    ALTER TABLE workout_sessions ADD COLUMN ai_coaching_notes jsonb DEFAULT '{}';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workout_sessions' AND column_name = 'performance_score'
  ) THEN
    ALTER TABLE workout_sessions ADD COLUMN performance_score numeric;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workout_sessions' AND column_name = 'ai_summary'
  ) THEN
    ALTER TABLE workout_sessions ADD COLUMN ai_summary text;
  END IF;
END $$;

-- Create performance_metrics table
CREATE TABLE IF NOT EXISTS performance_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_name text NOT NULL,
  metric_date date DEFAULT CURRENT_DATE,
  avg_weight numeric DEFAULT 0,
  max_weight numeric DEFAULT 0,
  total_volume numeric DEFAULT 0,
  avg_reps numeric DEFAULT 0,
  avg_amplitude numeric DEFAULT 0,
  performance_trend text DEFAULT 'stable',
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_performance_trend CHECK (performance_trend IN ('improving', 'stable', 'declining'))
);

ALTER TABLE performance_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own performance metrics"
  ON performance_metrics FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own performance metrics"
  ON performance_metrics FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own performance metrics"
  ON performance_metrics FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own performance metrics"
  ON performance_metrics FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_subscription_tiers_user_id ON subscription_tiers(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_tiers_active ON subscription_tiers(user_id, is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_performance_metrics_user_exercise ON performance_metrics(user_id, exercise_name);
CREATE INDEX IF NOT EXISTS idx_performance_metrics_date ON performance_metrics(metric_date);

-- Function to calculate performance trend
CREATE OR REPLACE FUNCTION calculate_performance_trend(
  p_user_id uuid,
  p_exercise_name text,
  p_days_back integer DEFAULT 30
)
RETURNS text AS $$
DECLARE
  recent_avg numeric;
  previous_avg numeric;
  trend text;
BEGIN
  SELECT AVG(total_volume) INTO recent_avg
  FROM performance_metrics
  WHERE user_id = p_user_id
    AND exercise_name = p_exercise_name
    AND metric_date >= CURRENT_DATE - (p_days_back / 2)
    AND metric_date <= CURRENT_DATE;

  SELECT AVG(total_volume) INTO previous_avg
  FROM performance_metrics
  WHERE user_id = p_user_id
    AND exercise_name = p_exercise_name
    AND metric_date >= CURRENT_DATE - p_days_back
    AND metric_date < CURRENT_DATE - (p_days_back / 2);

  IF recent_avg IS NULL OR previous_avg IS NULL THEN
    RETURN 'stable';
  END IF;

  IF recent_avg > previous_avg * 1.1 THEN
    trend := 'improving';
  ELSIF recent_avg < previous_avg * 0.9 THEN
    trend := 'declining';
  ELSE
    trend := 'stable';
  END IF;

  RETURN trend;
END;
$$ LANGUAGE plpgsql;
