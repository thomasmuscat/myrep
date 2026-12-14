/*
  Coaching IA par Claude : formules, programmes sur plusieurs semaines, récap de fin de séance.

  Conséquences (aucune donnée supprimée) :
  1. Formules :
     - « free »    → Gratuit : suivi, stats, trophées, boîtier. Plus d'IA (0 appel).
     - « pro »     → renommée « coach » (même id, les abonnements existants suivent) :
                     récap IA de fin de séance + programmes créés par l'IA.
     - « premium » → tout Coach + conseil IA après chaque série.
     Les prix existants (9,99 / 19,99) sont des valeurs provisoires, à fixer plus tard.
  2. Nouvelle table `programs` (un programme = plusieurs séances `workouts`).
     Colonnes ajoutées à `workouts` : program_id, program_week, program_day (nulles
     pour les séances existantes). Supprimer un programme supprime ses séances ;
     l'historique (`workout_history`) n'est jamais touché.
  3. `workout_history` : colonnes workout_id (séance d'origine, mise à NULL si la séance
     est supprimée) et ai_recap (récap IA, écrit uniquement par le serveur).
  4. `ai_feedback_log` : nouveau type « session_recap ».
*/

-- 1. Formules -----------------------------------------------------------------
ALTER TABLE ai_subscription_plans
  ADD COLUMN IF NOT EXISTS has_session_recap boolean NOT NULL DEFAULT false;

UPDATE ai_subscription_plans SET
  display_name = 'Gratuit',
  description = 'Suivi des séances, statistiques, trophées et boîtier MyRep.',
  max_ai_calls_per_month = 0,
  has_series_feedback = false,
  has_session_recap = false,
  has_session_generation = false,
  has_advanced_analytics = false,
  features = '["Suivi des séances", "Statistiques et trophées", "Boîtier MyRep"]'::jsonb
WHERE name = 'free';

UPDATE ai_subscription_plans SET
  name = 'coach',
  display_name = 'Coach',
  description = 'Récap IA à la fin de chaque séance et programmes créés par le coach IA.',
  max_ai_calls_per_month = 60,
  has_series_feedback = false,
  has_session_recap = true,
  has_session_generation = true,
  has_advanced_analytics = true,
  features = '["Récap IA en fin de séance", "Programmes sur plusieurs semaines", "Coach IA spécialiste musculation"]'::jsonb
WHERE name = 'pro';

UPDATE ai_subscription_plans SET
  display_name = 'Premium',
  description = 'Tout Coach, plus un conseil IA après chaque série : charge, répétitions et repos pour la suivante.',
  max_ai_calls_per_month = 3000,
  has_series_feedback = true,
  has_session_recap = true,
  has_session_generation = true,
  has_advanced_analytics = true,
  features = '["Tout Coach", "Conseil IA après chaque série", "Corrections techniques d''après le boîtier"]'::jsonb
WHERE name = 'premium';

-- 2. Programmes ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  goal text,
  description text,
  weeks integer NOT NULL DEFAULT 1 CHECK (weeks BETWEEN 1 AND 12),
  sessions_per_week integer NOT NULL DEFAULT 1 CHECK (sessions_per_week BETWEEN 1 AND 7),
  plan jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS programs_user_id_idx ON programs(user_id);

ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own programs" ON programs
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users create own programs" ON programs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users update own programs" ON programs
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users delete own programs" ON programs
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

ALTER TABLE workouts
  ADD COLUMN IF NOT EXISTS program_id uuid REFERENCES programs(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS program_week integer,
  ADD COLUMN IF NOT EXISTS program_day integer;

CREATE INDEX IF NOT EXISTS workouts_program_id_idx ON workouts(program_id);

-- 3. Historique ----------------------------------------------------------------
ALTER TABLE workout_history
  ADD COLUMN IF NOT EXISTS workout_id uuid REFERENCES workouts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ai_recap jsonb;

CREATE INDEX IF NOT EXISTS workout_history_workout_id_idx ON workout_history(workout_id);

-- Le récap IA est écrit par le serveur : l'utilisateur ne peut pas le falsifier.
-- (Un REVOKE par colonne serait sans effet, le droit UPDATE étant accordé sur la table.)
CREATE OR REPLACE FUNCTION protect_ai_recap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.ai_recap := NULL;
    ELSE
      NEW.ai_recap := OLD.ai_recap;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION protect_ai_recap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS protect_ai_recap ON workout_history;
CREATE TRIGGER protect_ai_recap
  BEFORE INSERT OR UPDATE ON workout_history
  FOR EACH ROW EXECUTE FUNCTION protect_ai_recap();

-- 4. Journal IA ----------------------------------------------------------------
ALTER TABLE ai_feedback_log DROP CONSTRAINT IF EXISTS ai_feedback_log_feedback_type_check;
ALTER TABLE ai_feedback_log ADD CONSTRAINT ai_feedback_log_feedback_type_check
  CHECK (feedback_type = ANY (ARRAY['series_feedback', 'exercise_feedback', 'session_feedback', 'build_session', 'session_recap']));
