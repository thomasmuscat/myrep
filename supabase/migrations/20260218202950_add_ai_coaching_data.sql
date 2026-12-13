/*
  # Ajouter les tables pour le coaching IA

  1. Nouvelles tables
    - `user_profiles_extended`
      - Profil utilisateur étendu pour l'IA (âge, taille, poids, niveau, objectif, etc.)
    - `workout_history`
      - Historique des séances avec performances détaillées
    - `series_performances`
      - Données de performance par série (vitesse, ROM, fatigue, etc.)
    - `ai_feedback_log`
      - Log des feedbacks IA reçus
  
  2. Sécurité
    - Enable RLS sur toutes les tables
    - Policies pour que les utilisateurs accèdent uniquement à leurs données
*/

-- Table profil utilisateur étendu
CREATE TABLE IF NOT EXISTS user_profiles_extended (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  age integer,
  height_cm integer,
  weight_kg numeric(5,2),
  fitness_level text CHECK (fitness_level IN ('beginner', 'intermediate', 'advanced', 'expert')),
  goal text,
  training_frequency integer DEFAULT 3,
  injuries text,
  available_equipment text[] DEFAULT ARRAY[]::text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE user_profiles_extended ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own extended profile"
  ON user_profiles_extended FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own extended profile"
  ON user_profiles_extended FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own extended profile"
  ON user_profiles_extended FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Table historique des séances
CREATE TABLE IF NOT EXISTS workout_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  workout_name text NOT NULL,
  workout_date timestamptz DEFAULT now(),
  duration_minutes integer,
  total_volume numeric(10,2),
  exercises jsonb NOT NULL,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE workout_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own workout history"
  ON workout_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own workout history"
  ON workout_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Table performances par série
CREATE TABLE IF NOT EXISTS series_performances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  workout_history_id uuid REFERENCES workout_history(id) ON DELETE CASCADE,
  exercise_name text NOT NULL,
  set_number integer NOT NULL,
  reps integer NOT NULL,
  weight_kg numeric(6,2) NOT NULL,
  rep_speed_avg numeric(5,3),
  rep_speed_last numeric(5,3),
  rom_percent numeric(5,2),
  fatigue_index numeric(5,2),
  form_score numeric(5,2),
  bounce_flag boolean DEFAULT false,
  sway_flag boolean DEFAULT false,
  cheat_flag boolean DEFAULT false,
  velocity numeric(5,3),
  power integer,
  quality numeric(5,2),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE series_performances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own series performances"
  ON series_performances FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own series performances"
  ON series_performances FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Table log des feedbacks IA
CREATE TABLE IF NOT EXISTS ai_feedback_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  feedback_type text CHECK (feedback_type IN ('series_feedback', 'exercise_feedback', 'session_feedback', 'build_session')) NOT NULL,
  request_payload jsonb NOT NULL,
  response_payload jsonb NOT NULL,
  prompt_id text,
  prompt_version text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_feedback_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own AI feedback log"
  ON ai_feedback_log FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own AI feedback log"
  ON ai_feedback_log FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Index pour optimiser les requêtes
CREATE INDEX IF NOT EXISTS idx_workout_history_user_date ON workout_history(user_id, workout_date DESC);
CREATE INDEX IF NOT EXISTS idx_series_performances_user ON series_performances(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_feedback_log_user ON ai_feedback_log(user_id, created_at DESC);
