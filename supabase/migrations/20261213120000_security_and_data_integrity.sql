/*
  # Sécurité et intégrité des données — refonte MyRep (décembre 2026)

  Cette migration est ADDITIVE ou RESTRICTIVE : elle ne supprime aucune table, aucune
  colonne ni aucune donnée utilisateur. Elle peut être rejouée sans erreur.

  ## 1. Failles corrigées (RLS)
  - `user_ai_subscriptions` : un utilisateur pouvait s'attribuer lui-même le plan Premium
    (INSERT) ou remettre son compteur d'appels IA à zéro (UPDATE) avec la clé anonyme.
    → seules les fonctions serveur (service_role) et les triggers peuvent désormais écrire.
  - `mpi_rankings` : la politique « System can manage rankings » (FOR ALL … USING true)
    permettait à tout utilisateur connecté de modifier ou supprimer le classement de tous.
  - `mpi_user_profiles` : un utilisateur pouvait écrire son propre record MPI → écriture
    réservée au trigger (désormais SECURITY DEFINER).
  - `increment_ai_call_counter` / `reset_ai_calls_counter` (SECURITY DEFINER) étaient
    appelables par n'importe qui, pour n'importe quel `p_user_id` (consommation du quota
    d'un autre utilisateur, remise à zéro globale). → réservées au service_role.

  ## 2. Bugs fonctionnels corrigés
  - `workout_history` n'avait pas de politique DELETE : la suppression depuis l'écran
    Historique échouait silencieusement. Ajout des politiques DELETE et UPDATE (propriétaire).
  - Le profil (`profiles`) et l'abonnement gratuit sont créés côté serveur à l'inscription
    (trigger `handle_new_user`), y compris quand la confirmation d'e-mail est activée.
  - La remise à zéro mensuelle du quota comparait uniquement le MOIS (décembre 2026 et
    décembre 2027 étaient considérés identiques).

  ## 3. Nouvelles colonnes (nullable, avec valeur par défaut — aucun impact sur l'existant)
  - `exercises.weight_kg`, `technique_type`, `technique_params`, `linked_exercises`, `tempo` :
    la charge et la technique saisies à la création d'une séance étaient jusqu'ici perdues
    (colonnes absentes) et la séance affichait « undefined kg ».

  ## Conséquences
  - Les écrans qui créaient l'abonnement gratuit côté client continuent de fonctionner :
    l'abonnement existe déjà grâce au trigger et à la reprise de données ci-dessous.
  - Le changement de plan payant depuis l'application est bloqué tant qu'aucun paiement
    n'est intégré (voir AISubscriptionService / écran Profil).
*/

-- ---------------------------------------------------------------------------
-- 1. Abonnements IA : plus d'écriture directe par le client
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can insert own AI subscription" ON user_ai_subscriptions;
DROP POLICY IF EXISTS "Users can update own AI subscription" ON user_ai_subscriptions;

CREATE OR REPLACE FUNCTION reset_ai_calls_counter()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_ai_subscriptions
  SET ai_calls_this_month = 0,
      last_reset_at = now()
  WHERE status = 'active'
    AND date_trunc('month', last_reset_at) < date_trunc('month', now());
END;
$$;

CREATE OR REPLACE FUNCTION increment_ai_call_counter(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription_id uuid;
BEGIN
  PERFORM reset_ai_calls_counter();

  -- Incrément atomique, uniquement si la limite du plan n'est pas atteinte.
  UPDATE user_ai_subscriptions us
  SET ai_calls_this_month = us.ai_calls_this_month + 1,
      updated_at = now()
  FROM ai_subscription_plans p
  WHERE us.plan_id = p.id
    AND us.user_id = p_user_id
    AND us.status = 'active'
    AND us.ai_calls_this_month < p.max_ai_calls_per_month
  RETURNING us.id INTO v_subscription_id;

  RETURN v_subscription_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION increment_ai_call_counter(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION reset_ai_calls_counter() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION increment_ai_call_counter(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION reset_ai_calls_counter() TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Power Index : classement et profils en lecture seule pour les clients
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "System can manage rankings" ON mpi_rankings;
DROP POLICY IF EXISTS "Users can insert own MPI profile" ON mpi_user_profiles;
DROP POLICY IF EXISTS "Users can update own MPI profile" ON mpi_user_profiles;

-- Le trigger écrit dans mpi_user_profiles : il doit s'exécuter avec les droits du propriétaire.
ALTER FUNCTION update_user_mpi_profile() SECURITY DEFINER;
ALTER FUNCTION update_user_mpi_profile() SET search_path = public;
ALTER FUNCTION detect_athlete_profile(uuid) SET search_path = public;

-- ---------------------------------------------------------------------------
-- 3. Historique : suppression et correction par le propriétaire
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can delete own workout history" ON workout_history;
CREATE POLICY "Users can delete own workout history"
  ON workout_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workout history" ON workout_history;
CREATE POLICY "Users can update own workout history"
  ON workout_history FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4. Exercices : charge et technique d'entraînement
-- ---------------------------------------------------------------------------
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS weight_kg numeric(6,2) DEFAULT 0;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS technique_type text;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS technique_params jsonb;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS linked_exercises jsonb;
-- Tempo cible « excentrique-pause-concentrique-pause », ex. « 3-1-1-0 ».
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS tempo text;

-- ---------------------------------------------------------------------------
-- 5. Création automatique du profil et de l'abonnement gratuit
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  free_plan uuid;
BEGIN
  INSERT INTO profiles (id, email, full_name, age, weight, height, fitness_level, goals)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    NULLIF(meta->>'full_name', ''),
    NULLIF(meta->>'age', '')::integer,
    NULLIF(meta->>'weight', '')::numeric,
    NULLIF(meta->>'height', '')::numeric,
    COALESCE(NULLIF(meta->>'fitness_level', ''), 'beginner'),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(meta->'goals')), '{}')
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO free_plan FROM ai_subscription_plans WHERE name = 'free' LIMIT 1;
  IF free_plan IS NOT NULL THEN
    INSERT INTO user_ai_subscriptions (user_id, plan_id, status)
    SELECT NEW.id, free_plan, 'active'
    WHERE NOT EXISTS (
      SELECT 1 FROM user_ai_subscriptions WHERE user_id = NEW.id AND status = 'active'
    );
  END IF;

  RETURN NEW;
EXCEPTION WHEN others THEN
  -- Ne jamais bloquer la création du compte : le client sait recréer le profil.
  RAISE WARNING 'handle_new_user: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Reprise : abonnement gratuit pour les comptes existants qui n'en ont pas
-- (ils ne pourront plus le créer eux-mêmes après la suppression de la politique INSERT).
INSERT INTO user_ai_subscriptions (user_id, plan_id, status)
SELECT u.id, p.id, 'active'
FROM auth.users u
CROSS JOIN LATERAL (SELECT id FROM ai_subscription_plans WHERE name = 'free' LIMIT 1) p
WHERE NOT EXISTS (
  SELECT 1 FROM user_ai_subscriptions s WHERE s.user_id = u.id AND s.status = 'active'
);
