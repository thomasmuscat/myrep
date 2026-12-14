# Changelog - Système de Coaching IA

## Fichiers Créés

### Services Backend
1. **`components/AICoachingService.ts`** (NEW)
   - Service principal de coaching IA
   - Création de programmes personnalisés
   - Ajustements en temps réel
   - Génération de récapitulatifs

2. **`components/PerformanceAnalyticsService.ts`** (NEW)
   - Analyse des données de performance
   - Historique des exercices
   - Calcul des tendances
   - Formatage pour l'IA

3. **`components/SubscriptionService.ts`** (NEW)
   - Gestion des 3 niveaux d'abonnement
   - Vérification des fonctionnalités
   - Gestion des expirations

### Composants UI
4. **`components/RealtimeCoachingPanel.tsx`** (NEW)
   - Modal de coaching pendant les séances
   - Affichage des ajustements suggérés
   - Application des modifications

5. **`components/SessionSummaryModal.tsx`** (NEW)
   - Modal de récapitulatif de fin de séance
   - Score de performance
   - Points forts et améliorations
   - Recommandations

6. **`components/SubscriptionCard.tsx`** (NEW)
   - Affichage de l'abonnement dans le profil
   - Liste des fonctionnalités
   - Bouton d'upgrade

### Documentation
7. **`AI_COACHING_SYSTEM.md`** (NEW)
   - Documentation complète du système
   - Architecture et services
   - Guides d'intégration
   - Formats de réponse

8. **`QUICK_START.md`** (NEW)
   - Guide de démarrage rapide
   - Étapes de test
   - Configuration requise
   - Exemples d'utilisation

9. **`CHANGELOG_AI_SYSTEM.md`** (NEW)
   - Ce fichier - liste des changements

## Fichiers Modifiés

### Configuration
1. **`app.config.js`** (MODIFIED)
   - Ajout de `DEEPSEEK_API_URL` dans `extra`

### Écrans
2. **`app/workout/ai-coach.tsx`** (MODIFIED)
   - Intégration de `AICoachingService`
   - Intégration de `PerformanceAnalyticsService`
   - Intégration de `SubscriptionService`
   - Vérification du niveau d'abonnement
   - Récupération des données de performance
   - Sauvegarde dans Supabase au lieu de AsyncStorage
   - Ajout de state pour userId et subscriptionTier

### Base de Données (Migration)
3. **`supabase/migrations/add_subscription_and_performance_tracking.sql`** (NEW)
   - Table `subscription_tiers`
     - id, user_id, tier_level, started_at, expires_at, is_active
   - Colonnes ajoutées à `exercise_logs`
     - amplitude_percentage, execution_time, ai_adjustments
   - Colonnes ajoutées à `workout_sessions`
     - ai_coaching_notes, performance_score, ai_summary
   - Table `performance_metrics`
     - Métriques agrégées par exercice
   - Fonction `calculate_performance_trend()`

## Modifications Détaillées

### app/workout/ai-coach.tsx

#### Imports Ajoutés
```typescript
import AICoachingService, { WorkoutCreationRequest } from '../../components/AICoachingService';
import PerformanceAnalyticsService from '../../components/PerformanceAnalyticsService';
import SubscriptionService from '../../components/SubscriptionService';
import { getCurrentUser } from '../../components/SupabaseAuthService';
import { createWorkout, addExerciseToWorkout } from '../../components/SupabaseWorkoutService';
```

#### State Ajouté
```typescript
const [userId, setUserId] = useState<string | null>(null);
const [subscriptionTier, setSubscriptionTier] = useState<string>('basic');
const aiCoachingService = useRef(AICoachingService.getInstance()).current;
const performanceService = useRef(PerformanceAnalyticsService.getInstance()).current;
const subscriptionService = useRef(SubscriptionService.getInstance()).current;
```

#### useEffect pour Charger les Données Utilisateur
```typescript
useEffect(() => {
  const loadUserData = async () => {
    try {
      const user = await getCurrentUser();
      if (user) {
        setUserId(user.id);
        const subscription = await subscriptionService.getUserSubscription(user.id);
        setSubscriptionTier(subscription.tier);

        if (subscription.tier === 'basic') {
          // Affiche un message d'upgrade
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };
  loadUserData();
}, []);
```

#### Fonction sendMessage Améliorée
- Vérification du niveau d'abonnement
- Récupération des données de performance
- Récupération de la dernière séance
- Utilisation de `AICoachingService.createWorkout()`
- Messages adaptés selon l'abonnement

#### Fonctions saveRecommendedWorkout et startRecommendedWorkout
- Changement de `saveWorkout()` (AsyncStorage) vers `createWorkout()` (Supabase)
- Utilisation de `addExerciseToWorkout()` pour chaque exercice
- Sauvegarde dans la base de données cloud

## Structure des Données

### SubscriptionTiers
```typescript
{
  basic: {
    tier: 'basic',
    features: {
      basicCounter: true,
      aiWorkoutCreation: false,
      realtimeCoaching: false,
      ...
    }
  },
  intermediate: {
    tier: 'intermediate',
    features: {
      basicCounter: true,
      aiWorkoutCreation: true,
      realtimeCoaching: false,
      ...
    }
  },
  premium: {
    tier: 'premium',
    features: {
      basicCounter: true,
      aiWorkoutCreation: true,
      realtimeCoaching: true,
      ...
    }
  }
}
```

### Performance Data Structure
```typescript
{
  recent_sessions: [...],
  exercise_metrics: [
    {
      exercise_name: "Squat",
      avg_weight: 80,
      max_weight: 100,
      total_volume: 3200,
      avg_reps: 10,
      avg_amplitude: 95,
      performance_trend: 'improving'
    }
  ],
  overall_trend: 'improving',
  total_workouts: 15,
  total_volume_last_30_days: 45000,
  avg_session_duration: 45
}
```

### AI Response Formats

#### Workout Creation
```json
{
  "type": "workout_creation",
  "message": "Voici un programme adapté...",
  "workout": {
    "name": "Upper Body Intense",
    "description": "...",
    "duration": 45,
    "category": "Force",
    "exercises": [...]
  }
}
```

#### Realtime Adjustment
```json
{
  "type": "realtime_adjustment",
  "adjustment": {
    "action": "reduce_weight",
    "recommendation": "...",
    "newWeight": 55,
    "newReps": 10,
    "encouragement": "..."
  }
}
```

#### Session Summary
```json
{
  "type": "session_summary",
  "summary": {
    "performanceScore": 85,
    "overallFeedback": "...",
    "strengths": [...],
    "improvements": [...],
    "nextSessionRecommendations": "...",
    "highlights": [...]
  }
}
```

## Fonctionnalités par Niveau d'Abonnement

### 🆓 Basic
- Compteur de répétitions basique
- Bibliothèque d'exercices
- Historique des séances

### 💎 Intermediate
- ✅ **Création de programmes par IA**
- ✅ **Analyses de performance détaillées**
- Exercices personnalisés
- Statistiques avancées

### 👑 Premium
- ✅ **Coaching en temps réel**
- ✅ **Ajustements adaptatifs pendant la séance**
- ✅ **Récapitulatifs détaillés avec IA**
- Planning hebdomadaire/mensuel
- Toutes les fonctionnalités

## Dépendances

Aucune nouvelle dépendance npm ajoutée. Le système utilise :
- Supabase (déjà installé)
- DeepSeek API (configuration existante)
- React Native et Expo (existant)

## Configuration Requise

### Variables d'Environnement (.env)
```env
EXPO_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=xxxxx
EXPO_PUBLIC_DEEPSEEK_API_KEY=sk-xxxxx
EXPO_PUBLIC_DEEPSEEK_API_URL=https://api.deepseek.com/v1
```

### Migrations Supabase
Exécutée automatiquement :
- `add_subscription_and_performance_tracking.sql`

## Tests Recommandés

1. **Test Création de Programme**
   ```typescript
   // Créer un abonnement Premium de test
   await SubscriptionService.getInstance().createSubscription(
     userId,
     'premium',
     new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
   );

   // Aller dans l'écran AI Coach
   // Demander : "Crée-moi un programme haut du corps intense"
   ```

2. **Test Coaching Temps Réel**
   ```typescript
   // Pendant une séance, déclencher le panel
   <RealtimeCoachingPanel
     visible={true}
     userId={userId}
     exerciseName="Squat"
     currentSet={2}
     totalSets={4}
     plannedReps={10}
     actualReps={7}  // Moins que prévu
     plannedWeight={80}
     actualWeight={80}
     onClose={() => {}}
     onApplyAdjustment={(adj) => console.log(adj)}
   />
   ```

3. **Test Récapitulatif**
   ```typescript
   // Après une séance
   <SessionSummaryModal
     visible={true}
     userId={userId}
     workoutName="Test Workout"
     durationMinutes={45}
     exercises={[...]}
     onClose={() => {}}
   />
   ```

## Migration depuis l'Ancien Système

### Avant (AsyncStorage)
```typescript
const savedWorkout = await saveWorkout({...});
```

### Après (Supabase)
```typescript
const savedWorkout = await createWorkout(userId, {...});
for (const ex of exercises) {
  await addExerciseToWorkout(savedWorkout.id, ex);
}
```

## Compatibilité

- ✅ Compatible avec le système existant
- ✅ Les visuels existants sont préservés
- ✅ Pas de breaking changes
- ✅ Ajout de fonctionnalités uniquement
- ✅ Système d'abonnement transparent

## Performance

- Les requêtes IA prennent 1-3 secondes
- Les données de performance sont mises en cache
- Les abonnements sont vérifiés en mémoire
- Les analytics sont calculés à la demande

## Sécurité

- ✅ RLS activé sur toutes les tables
- ✅ Vérification d'abonnement côté serveur possible
- ✅ Données utilisateur isolées
- ✅ API keys dans variables d'environnement

## Support

Pour questions ou problèmes :
1. Consultez `AI_COACHING_SYSTEM.md` pour la doc complète
2. Consultez `QUICK_START.md` pour démarrage rapide
3. Vérifiez les logs dans la console
4. Testez avec différents niveaux d'abonnement

## Prochaines Étapes

Pour continuer le développement :

1. **Intégrer dans l'écran workout existant**
   - Ajouter `RealtimeCoachingPanel`
   - Déclencher après chaque série si Premium
   - Enregistrer les ajustements appliqués

2. **Ajouter la page d'abonnement**
   - Créer `/app/subscription/upgrade.tsx`
   - Intégrer système de paiement
   - Gérer les changements d'abonnement

3. **Améliorer le profil**
   - Ajouter `SubscriptionCard`
   - Afficher statistiques de performance
   - Historique des séances

4. **Optimisations**
   - Mettre en cache les réponses IA similaires
   - Précharger les données de performance
   - Ajouter mode offline

5. **Analytics**
   - Tracker utilisation des fonctionnalités
   - Mesurer satisfaction utilisateur
   - Analyser taux de conversion

## Notes Importantes

⚠️ **L'IA nécessite des données** : Plus l'utilisateur a d'historique, meilleurs seront les programmes générés.

⚠️ **Coût de l'API** : Chaque requête DeepSeek consomme des tokens. Limitez le coaching temps réel aux utilisateurs Premium.

⚠️ **Fallbacks** : Toujours prévoir des réponses par défaut si l'IA échoue.

⚠️ **Abonnements par défaut** : Créez automatiquement un abonnement "basic" pour chaque nouvel utilisateur.

---

**Version** : 1.0.0
**Date** : 2024
**Auteur** : Système de Coaching IA
