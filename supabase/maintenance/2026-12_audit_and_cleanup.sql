/*
  Requêtes de contrôle à exécuter MANUELLEMENT (SQL Editor Supabase) après revue.
  Rien n'est supprimé tant que les blocs DELETE restent commentés.

  1) Doublons d'historique
     Jusqu'à la refonte, chaque fin de séance écrivait DEUX lignes dans workout_history :
     - recordWorkoutCompletion()  → total_volume NULL
     - saveWorkoutHistory()       → total_volume renseigné
     Conséquence : nombre de séances, répétitions, tonnage et trophées doublés.
*/

-- Aperçu des doublons (ligne sans volume ayant une jumelle avec volume, même nom, < 60 s)
SELECT d.id, d.user_id, d.workout_name, d.workout_date
FROM workout_history d
WHERE d.total_volume IS NULL
  AND EXISTS (
    SELECT 1 FROM workout_history k
    WHERE k.user_id = d.user_id
      AND k.workout_name = d.workout_name
      AND k.total_volume IS NOT NULL
      AND k.id <> d.id
      AND abs(extract(epoch FROM (k.workout_date - d.workout_date))) < 60
  );

-- Suppression (décommenter après vérification de l'aperçu)
-- DELETE FROM workout_history d
-- WHERE d.total_volume IS NULL
--   AND EXISTS (
--     SELECT 1 FROM workout_history k
--     WHERE k.user_id = d.user_id
--       AND k.workout_name = d.workout_name
--       AND k.total_volume IS NOT NULL
--       AND k.id <> d.id
--       AND abs(extract(epoch FROM (k.workout_date - d.workout_date))) < 60
--   );

/*
  2) Abonnements payants obtenus sans paiement
     L'écran Profil permettait de passer Pro/Premium gratuitement (aucun paiement intégré).
*/
SELECT s.user_id, p.name AS plan, s.started_at, s.expires_at
FROM user_ai_subscriptions s
JOIN ai_subscription_plans p ON p.id = s.plan_id
WHERE s.status = 'active' AND p.price_monthly > 0;

/*
  3) Tables référencées par l'ancien code mais absentes des migrations du dépôt.
     Si elles existent en production (créées hors migrations), les données qu'elles
     contiennent ne sont plus lues par l'application : à comparer avec `profiles`.
*/
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('users', 'user_profiles', 'subscription_tiers');
