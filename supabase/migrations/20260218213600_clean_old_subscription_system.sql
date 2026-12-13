/*
  # Nettoyage de l'ancien système d'abonnement

  1. Suppressions
    - Fonction RPC `get_user_subscription_tier` (obsolète, utilise l'ancienne table)
    - Tables `subscriptions` et `subscription_tiers` (remplacées par `user_ai_subscriptions` et `ai_subscription_plans`)
  
  2. Raison
    - Ces éléments utilisent l'ancien système d'abonnement
    - La fonction RPC `get_user_subscription_tier` peut causer des erreurs car elle référence des tables obsolètes
    - Le nouveau système utilise `user_ai_subscriptions` et `ai_subscription_plans`
*/

-- Supprimer la fonction RPC obsolète
DROP FUNCTION IF EXISTS get_user_subscription_tier(uuid);

-- Supprimer les anciennes tables (avec CASCADE pour supprimer les dépendances)
DROP TABLE IF EXISTS subscriptions CASCADE;
DROP TABLE IF EXISTS subscription_tiers CASCADE;
