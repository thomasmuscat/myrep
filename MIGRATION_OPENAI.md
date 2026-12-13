# Migration vers OpenAI ChatGPT avec Prompts Personnalisés

## Résumé des changements

Le système d'IA utilise maintenant **OpenAI ChatGPT avec vos prompts personnalisés** via les Supabase Edge Functions. Tous les appels IA passent par des Edge Functions sécurisées hébergées sur Supabase.

**Prompt ID utilisé :** `pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268`

## Fichiers supprimés

- `components/DataMigrationService.ts` - Service Firebase obsolète (remplacé par Supabase)
- `components/WorkoutStorage.ts.backup` - Fichier de backup obsolète

## Fichiers mis à jour

### `app/workout/ai-coach.tsx`
- ✅ Suppression de l'import de `DeepSeekService` et `AICoachingService`
- ✅ Ajout de l'import de `supabase` pour appeler les Edge Functions
- ✅ Remplacement de `aiCoachingService.createWorkout()` par un appel direct à l'Edge Function `build-session`
- ✅ Ajout de la récupération du profil utilisateur pour construire le payload de la requête
- ✅ Création de la fonction `extractWorkoutFromEdgeFunction()` pour parser la réponse JSON de l'Edge Function
- ✅ Mise à jour du type `RecommendedWorkout` pour inclure le champ `notes`

### `types/env.d.ts`
- ✅ Suppression des variables d'environnement DeepSeek :
  - `EXPO_PUBLIC_DEEPSEEK_API_KEY`
  - `EXPO_PUBLIC_DEEPSEEK_API_URL`
  - `EXPO_PUBLIC_DEEPSEEK_API_TIMEOUT`
  - `EXPO_PUBLIC_DEEPSEEK_API_MAX_RETRIES`

## Architecture actuelle

### Edge Functions disponibles

1. **`build-session`** - Génération de programmes d'entraînement personnalisés
   - Utilise OpenAI GPT-4o
   - Vérifie l'abonnement IA de l'utilisateur
   - Incrémente le compteur d'appels
   - Retourne une séance complète avec échauffement, exercices principaux et notes de coaching

2. **`series-feedback`** - Analyse en temps réel des performances
   - Utilise OpenAI GPT-4o
   - Vérifie l'abonnement IA de l'utilisateur
   - Analyse les données de série (reps, poids, vitesse, qualité)
   - Retourne des corrections techniques et ajustements

### Services côté client

- **`OpenAICoachingService.ts`** - Service principal pour les appels IA
  - Gère les appels aux Edge Functions
  - Intègre la vérification d'abonnement via `AISubscriptionService`
  - Utilisé dans `app/workout/[id].tsx` pour le coaching en temps réel

- **`AISubscriptionService.ts`** - Gestion des abonnements IA
  - Vérifie les permissions d'accès aux features IA
  - Gère le compteur d'appels mensuels
  - Retourne les informations d'abonnement

## Avantages de la migration

1. **Sécurité** - Les clés API OpenAI ne sont plus exposées côté client
2. **Performance** - GPT-4o offre de meilleures réponses que DeepSeek
3. **Cohérence** - Toute l'IA utilise maintenant le même provider (OpenAI)
4. **Scalabilité** - Les Edge Functions sont hébergées sur Supabase et scalent automatiquement
5. **Monitoring** - Tous les appels sont loggés dans `ai_feedback_log`

## Base de données

### Tables utilisées

- `user_ai_subscriptions` - Abonnements IA des utilisateurs
- `ai_subscription_plans` - Plans d'abonnement disponibles
- `ai_feedback_log` - Logs de tous les appels IA
- `series_performances` - Performances des séries d'exercices

### Fonctions RPC supprimées

- `get_user_subscription_tier` - Fonction obsolète utilisant l'ancien système d'abonnement

### Tables supprimées

- `subscriptions` - Ancien système d'abonnement (remplacé par `user_ai_subscriptions`)
- `subscription_tiers` - Anciens tiers d'abonnement (remplacés par `ai_subscription_plans`)

## Configuration requise

Les Edge Functions nécessitent la variable d'environnement suivante configurée dans Supabase :
- `OPENAI_API_KEY` - Clé API OpenAI (déjà configurée)

Les variables suivantes sont automatiquement disponibles :
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`

## Prochaines étapes

- ✅ Migration terminée
- ✅ DeepSeek complètement supprimé
- ✅ Ancien système d'abonnement nettoyé
- ⏳ Tests de l'Edge Function `build-session` depuis l'app
- ⏳ Tests de l'Edge Function `series-feedback` depuis l'app
