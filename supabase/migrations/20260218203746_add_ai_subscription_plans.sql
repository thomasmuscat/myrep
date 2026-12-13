/*
  # Ajouter les abonnements IA

  1. Nouvelles tables
    - `ai_subscription_plans`
      - Plans d'abonnement disponibles (Gratuit, Pro, Premium)
    - `user_ai_subscriptions`
      - Abonnements actifs des utilisateurs
  
  2. Modifications
    - Ajouter colonne ai_subscription_plan_id dans user_profiles_extended
  
  3. Sécurité
    - Enable RLS sur toutes les tables
    - Policies pour lecture et gestion des abonnements
*/

-- Table des plans d'abonnement IA
CREATE TABLE IF NOT EXISTS ai_subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  display_name text NOT NULL,
  description text,
  price_monthly numeric(10,2) DEFAULT 0,
  features jsonb DEFAULT '[]'::jsonb,
  max_ai_calls_per_month integer,
  has_series_feedback boolean DEFAULT false,
  has_session_generation boolean DEFAULT false,
  has_advanced_analytics boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read active subscription plans"
  ON ai_subscription_plans FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Table des abonnements utilisateurs
CREATE TABLE IF NOT EXISTS user_ai_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id uuid REFERENCES ai_subscription_plans(id) NOT NULL,
  status text CHECK (status IN ('active', 'cancelled', 'expired')) DEFAULT 'active',
  started_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  ai_calls_this_month integer DEFAULT 0,
  last_reset_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_ai_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own AI subscription"
  ON user_ai_subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own AI subscription"
  ON user_ai_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own AI subscription"
  ON user_ai_subscriptions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Insérer les plans d'abonnement par défaut
INSERT INTO ai_subscription_plans (name, display_name, description, price_monthly, features, max_ai_calls_per_month, has_series_feedback, has_session_generation, has_advanced_analytics)
VALUES 
  (
    'free',
    'Gratuit',
    'Accès de base aux fonctionnalités IA',
    0,
    '["Feedback basique", "5 analyses IA/mois", "Historique 2 semaines"]'::jsonb,
    5,
    true,
    false,
    false
  ),
  (
    'pro',
    'Pro',
    'Pour les athlètes sérieux',
    9.99,
    '["Feedback avancé", "50 analyses IA/mois", "Génération de séances", "Historique illimité", "Analytics avancées"]'::jsonb,
    50,
    true,
    true,
    true
  ),
  (
    'premium',
    'Premium',
    'Coaching IA illimité',
    19.99,
    '["Tout de Pro", "Analyses IA illimitées", "Coaching temps réel", "Programmes personnalisés", "Support prioritaire"]'::jsonb,
    999999,
    true,
    true,
    true
  )
ON CONFLICT (name) DO NOTHING;

-- Index pour optimiser les requêtes
CREATE INDEX IF NOT EXISTS idx_user_ai_subscriptions_user ON user_ai_subscriptions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_user_ai_subscriptions_expires ON user_ai_subscriptions(expires_at) WHERE status = 'active';

-- Fonction pour réinitialiser le compteur mensuel
CREATE OR REPLACE FUNCTION reset_ai_calls_counter()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE user_ai_subscriptions
  SET ai_calls_this_month = 0,
      last_reset_at = now()
  WHERE 
    status = 'active' 
    AND EXTRACT(MONTH FROM last_reset_at) != EXTRACT(MONTH FROM now());
END;
$$;

-- Fonction pour incrémenter le compteur d'appels IA
CREATE OR REPLACE FUNCTION increment_ai_call_counter(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_subscription_id uuid;
  v_max_calls integer;
  v_current_calls integer;
BEGIN
  -- Réinitialiser les compteurs si nécessaire
  PERFORM reset_ai_calls_counter();
  
  -- Récupérer l'abonnement actif de l'utilisateur
  SELECT 
    us.id,
    p.max_ai_calls_per_month,
    us.ai_calls_this_month
  INTO 
    v_subscription_id,
    v_max_calls,
    v_current_calls
  FROM user_ai_subscriptions us
  JOIN ai_subscription_plans p ON us.plan_id = p.id
  WHERE 
    us.user_id = p_user_id 
    AND us.status = 'active'
  LIMIT 1;
  
  -- Si pas d'abonnement, retourner false
  IF v_subscription_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Vérifier si la limite est atteinte
  IF v_current_calls >= v_max_calls THEN
    RETURN false;
  END IF;
  
  -- Incrémenter le compteur
  UPDATE user_ai_subscriptions
  SET 
    ai_calls_this_month = ai_calls_this_month + 1,
    updated_at = now()
  WHERE id = v_subscription_id;
  
  RETURN true;
END;
$$;
