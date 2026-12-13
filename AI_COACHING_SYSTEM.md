# Système de Coaching IA - Documentation Complète

## Vue d'ensemble

Ce système de coaching intelligent utilise **OpenAI ChatGPT avec vos prompts personnalisés** pour fournir un accompagnement personnalisé basé sur l'IA, avec trois niveaux d'abonnement et des fonctionnalités adaptatives.

**Technologie utilisée :** OpenAI GPT-4o avec Prompt ID `pmpt_69961e52b3ec8197a6225978e211d94c0a1345186d1b9268`

## Architecture du Système

### Services Principaux

#### 1. **AICoachingService** (`components/AICoachingService.ts`)

Service central qui orchestre toutes les fonctionnalités d'IA.

**Fonctionnalités :**
- Création de programmes d'entraînement personnalisés
- Ajustements en temps réel pendant les séances
- Génération de récapitulatifs de séances

**Méthodes principales :**

```typescript
// Créer un programme personnalisé
const response = await aiCoachingService.createWorkout({
  userMessage: "Je veux un programme haut du corps intense",
  userId: "user-id",
  performanceData: userData,
  lastWorkoutData: lastWorkout
});

// Ajuster un exercice en temps réel
const adjustment = await aiCoachingService.adjustExerciseInRealtime({
  userId: "user-id",
  exerciseName: "Développé couché",
  currentSet: 2,
  totalSets: 4,
  plannedReps: 10,
  actualReps: 7,
  plannedWeight: 60,
  actualWeight: 60
});

// Générer un récapitulatif de séance
const summary = await aiCoachingService.generateSessionSummary({
  userId: "user-id",
  workoutName: "Programme Upper Body",
  durationMinutes: 45,
  exercises: [...]
});
```

#### 2. **PerformanceAnalyticsService** (`components/PerformanceAnalyticsService.ts`)

Analyse les performances de l'utilisateur pour alimenter l'IA.

**Fonctionnalités :**
- Récupération des données de performance (30 derniers jours)
- Historique détaillé par exercice
- Calcul des tendances (progression, stabilité, baisse)
- Formatage des données pour l'IA

**Méthodes principales :**

```typescript
// Obtenir les données de performance
const performanceData = await performanceService.getUserPerformanceData(userId, 30);

// Obtenir l'historique d'un exercice spécifique
const exerciseHistory = await performanceService.getExerciseHistory(userId, "Squat", 10);

// Obtenir les données de la dernière séance
const lastWorkout = await performanceService.getLastWorkoutData(userId, workoutId);

// Formater pour l'IA
const aiContext = performanceService.formatPerformanceForAI(performanceData);
```

#### 3. **SubscriptionService** (`components/SubscriptionService.ts`)

Gère les niveaux d'abonnement et les fonctionnalités disponibles.

**Niveaux d'abonnement :**

| Niveau | Fonctionnalités |
|--------|----------------|
| **Basique** | Compteur de répétitions, Bibliothèque d'exercices |
| **Intermédiaire** | + Création par IA, Analyses de performance, Exercices personnalisés |
| **Premium** | + Coaching en temps réel, Planning hebdo/mensuel |

**Méthodes principales :**

```typescript
// Obtenir l'abonnement d'un utilisateur
const subscription = await subscriptionService.getUserSubscription(userId);

// Vérifier si une fonctionnalité est disponible
const canUseAI = subscriptionService.hasFeature(subscription, 'aiWorkoutCreation');

// Créer ou mettre à jour un abonnement
await subscriptionService.createSubscription(userId, 'premium', expirationDate);
```

## Structure de la Base de Données

### Tables Principales

#### `subscription_tiers`
Stocke les abonnements des utilisateurs.

```sql
- id: uuid
- user_id: uuid (foreign key)
- tier_level: 'basic' | 'intermediate' | 'premium'
- started_at: timestamptz
- expires_at: timestamptz (nullable)
- is_active: boolean
```

#### `exercise_logs` (amélioré)
Stocke les logs détaillés des exercices.

```sql
- id: uuid
- session_id: uuid
- exercise_id: uuid
- sets_completed: integer
- reps_completed: integer[] (array)
- weight_used: numeric[] (array)
- amplitude_percentage: numeric[] (array) -- NOUVEAU
- execution_time: numeric[] (array) -- NOUVEAU
- ai_adjustments: jsonb -- NOUVEAU
```

#### `workout_sessions` (amélioré)
Stocke les sessions d'entraînement.

```sql
- id: uuid
- user_id: uuid
- workout_id: uuid
- started_at: timestamptz
- completed_at: timestamptz
- duration_minutes: integer
- ai_coaching_notes: jsonb -- NOUVEAU
- performance_score: numeric -- NOUVEAU
- ai_summary: text -- NOUVEAU
```

#### `performance_metrics`
Stocke les métriques agrégées de performance.

```sql
- id: uuid
- user_id: uuid
- exercise_name: text
- metric_date: date
- avg_weight: numeric
- max_weight: numeric
- total_volume: numeric
- avg_reps: numeric
- avg_amplitude: numeric
- performance_trend: 'improving' | 'stable' | 'declining'
```

## Composants UI

### 1. **RealtimeCoachingPanel** (`components/RealtimeCoachingPanel.tsx`)

Modal de coaching en temps réel pendant les séances.

**Usage :**

```typescript
<RealtimeCoachingPanel
  visible={showCoaching}
  userId={userId}
  exerciseName="Développé couché"
  currentSet={2}
  totalSets={4}
  plannedReps={10}
  actualReps={7}
  plannedWeight={60}
  actualWeight={60}
  onClose={() => setShowCoaching(false)}
  onApplyAdjustment={(adjustment) => {
    // Appliquer les ajustements suggérés
    if (adjustment.newWeight) {
      setWeight(adjustment.newWeight);
    }
    if (adjustment.newReps) {
      setReps(adjustment.newReps);
    }
  }}
/>
```

**Fonctionnalités :**
- Analyse la performance en temps réel
- Suggère des ajustements (poids, reps, repos)
- Affiche des messages d'encouragement
- Permet d'appliquer ou ignorer les suggestions

### 2. **SessionSummaryModal** (`components/SessionSummaryModal.tsx`)

Modal de récapitulatif de fin de séance.

**Usage :**

```typescript
<SessionSummaryModal
  visible={showSummary}
  userId={userId}
  workoutName="Programme Upper Body"
  durationMinutes={45}
  exercises={[
    {
      name: "Développé couché",
      plannedSets: 4,
      completedSets: 4,
      plannedReps: 10,
      actualReps: [10, 10, 8, 8],
      plannedWeight: 60,
      actualWeights: [60, 60, 55, 55]
    },
    // ... autres exercices
  ]}
  onClose={() => setShowSummary(false)}
/>
```

**Fonctionnalités :**
- Score de performance (0-100)
- Feedback détaillé de l'IA
- Points forts et axes d'amélioration
- Moments forts de la séance
- Recommandations pour la prochaine fois

### 3. **SubscriptionCard** (`components/SubscriptionCard.tsx`)

Carte d'affichage de l'abonnement dans le profil.

**Usage :**

```typescript
<SubscriptionCard
  subscription={userSubscription}
  onUpgrade={() => router.push('/subscription/upgrade')}
/>
```

## Formats de Réponse de l'IA

### 1. Création de Programme

L'IA retourne un JSON structuré :

```json
{
  "name": "Programme Upper Body Intense",
  "description": "Programme axé sur le haut du corps avec intensité progressive",
  "duration": 45,
  "category": "Force",
  "exercises": [
    {
      "name": "Développé couché",
      "sets": 4,
      "reps": 10,
      "weight": 65,
      "restTime": 90,
      "notes": "Augmentation de 5kg par rapport à la dernière fois"
    }
  ]
}
```

### 2. Ajustement Temps Réel

```json
{
  "action": "reduce_weight",
  "recommendation": "Réduis le poids à 55kg pour maintenir une bonne exécution",
  "newWeight": 55,
  "newReps": 10,
  "newRestTime": 90,
  "encouragement": "Mieux vaut réduire la charge et bien exécuter !"
}
```

Actions possibles :
- `continue` : Continuer comme prévu
- `reduce_weight` : Réduire la charge
- `increase_weight` : Augmenter la charge
- `reduce_reps` : Réduire les répétitions
- `extend_rest` : Prolonger le repos
- `stop_exercise` : Arrêter l'exercice

### 3. Récapitulatif de Séance

```json
{
  "performanceScore": 85,
  "overallFeedback": "Excellente séance ! Tu as maintenu une bonne intensité...",
  "strengths": [
    "Force constante sur les développés",
    "Bonne exécution technique"
  ],
  "improvements": [
    "Augmenter l'amplitude sur les squats",
    "Réduire le temps de repos"
  ],
  "nextSessionRecommendations": "Pour la prochaine fois, essaie d'augmenter de 2.5kg sur les développés",
  "highlights": [
    {
      "exercise": "Développé couché",
      "achievement": "Nouveau record de poids !"
    }
  ]
}
```

## Intégration dans une Séance

Voici comment intégrer le coaching en temps réel dans votre écran de workout :

```typescript
import { useState } from 'react';
import RealtimeCoachingPanel from '../../components/RealtimeCoachingPanel';
import SessionSummaryModal from '../../components/SessionSummaryModal';
import SubscriptionService from '../../components/SubscriptionService';

export default function WorkoutScreen() {
  const [showCoaching, setShowCoaching] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [currentExercise, setCurrentExercise] = useState(null);
  const [sessionData, setSessionData] = useState([]);

  // Après chaque série, vérifier si coaching disponible
  const onSetComplete = async (exerciseData) => {
    const subscription = await SubscriptionService.getInstance().getUserSubscription(userId);

    if (subscription.features.realtimeCoaching) {
      // Analyser si l'utilisateur a besoin d'aide
      const needsHelp = exerciseData.actualReps < exerciseData.plannedReps * 0.8;

      if (needsHelp) {
        setCurrentExercise(exerciseData);
        setShowCoaching(true);
      }
    }

    // Enregistrer les données pour le récapitulatif
    setSessionData(prev => [...prev, exerciseData]);
  };

  // À la fin de la séance
  const onWorkoutComplete = async () => {
    const subscription = await SubscriptionService.getInstance().getUserSubscription(userId);

    if (subscription.tier !== 'basic') {
      setShowSummary(true);
    } else {
      // Afficher un message simple
      Alert.alert('Séance terminée !', 'Bon travail !');
    }
  };

  return (
    <View>
      {/* Votre interface de workout */}

      <RealtimeCoachingPanel
        visible={showCoaching}
        userId={userId}
        exerciseName={currentExercise?.name}
        currentSet={currentExercise?.currentSet}
        totalSets={currentExercise?.totalSets}
        plannedReps={currentExercise?.plannedReps}
        actualReps={currentExercise?.actualReps}
        plannedWeight={currentExercise?.plannedWeight}
        actualWeight={currentExercise?.actualWeight}
        onClose={() => setShowCoaching(false)}
        onApplyAdjustment={(adjustment) => {
          // Appliquer les ajustements
        }}
      />

      <SessionSummaryModal
        visible={showSummary}
        userId={userId}
        workoutName={workoutName}
        durationMinutes={durationMinutes}
        exercises={sessionData}
        onClose={() => {
          setShowSummary(false);
          router.back();
        }}
      />
    </View>
  );
}
```

## Enregistrement des Données

Pour que l'IA puisse analyser correctement les performances, assurez-vous d'enregistrer toutes les données :

```typescript
import { logExercise } from '../../components/SupabaseWorkoutService';

// Après chaque exercice
await logExercise({
  session_id: sessionId,
  exercise_id: exerciseId,
  sets_completed: 4,
  reps_completed: [10, 10, 8, 8],
  weight_used: [60, 60, 55, 55],
  amplitude_percentage: [100, 95, 90, 85], // Si capteur connecté
  execution_time: [3.5, 3.2, 3.8, 4.1], // Temps par rep
  ai_adjustments: {
    set_2: {
      action: "reduce_weight",
      applied: true
    }
  }
});
```

## Configuration de l'Abonnement par Défaut

Pour les nouveaux utilisateurs, créez un abonnement basique automatiquement :

```typescript
import { signUp } from '../../components/SupabaseAuthService';
import SubscriptionService from '../../components/SubscriptionService';

const handleSignUp = async (email: string, password: string) => {
  const { user } = await signUp(email, password);

  // Créer un abonnement basique par défaut
  await SubscriptionService.getInstance().createSubscription(
    user.id,
    'basic'
  );
};
```

## Tests et Démonstration

### Test avec Abonnement Premium

Pour tester toutes les fonctionnalités :

```typescript
// Dans votre console ou outil de debug
await SubscriptionService.getInstance().createSubscription(
  'user-id',
  'premium',
  new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 jours
);
```

### Scénarios de Test

1. **Création de Programme**
   - Tester avec historique de performances
   - Tester sans historique
   - Tester avec demande spécifique ("haut du corps intense")

2. **Coaching Temps Réel**
   - Faire moins de reps que prévu → Devrait suggérer réduction
   - Faire toutes les reps facilement → Devrait suggérer augmentation
   - Utiliser un poids différent du prévu

3. **Récapitulatif de Séance**
   - Séance complète réussie
   - Séance avec difficultés
   - Séance avec records personnels

## Limites et Considérations

1. **Coût de l'API DeepSeek**
   - Chaque requête consomme des tokens
   - Limiter le coaching temps réel aux utilisateurs Premium
   - Mettre en cache les réponses similaires si possible

2. **Temps de Réponse**
   - Les ajustements temps réel doivent être rapides (< 2s)
   - Afficher un loader pendant l'analyse
   - Avoir des fallbacks si l'API échoue

3. **Qualité des Données**
   - L'IA est aussi bonne que les données fournies
   - Encourager les utilisateurs à enregistrer précisément
   - Valider les données avant envoi à l'IA

## Améliorations Futures

1. **Capteurs Connectés**
   - Intégrer amplitude réelle depuis capteurs
   - Mesurer vitesse d'exécution
   - Détecter fatigue musculaire

2. **Planning Intelligent**
   - Générer programmes hebdomadaires/mensuels
   - Adapter selon récupération
   - Prévenir surentraînement

3. **Communauté**
   - Comparer performances avec amis
   - Défis communautaires
   - Partage de programmes

4. **Analyse Vidéo**
   - Analyser forme d'exécution
   - Corrections posturales
   - Validation technique

## Support et Documentation

Pour toute question ou problème :
1. Consultez cette documentation
2. Vérifiez les logs dans la console
3. Testez avec différents niveaux d'abonnement
4. Vérifiez la configuration de l'API DeepSeek

## Variables d'Environnement Requises

Assurez-vous que votre fichier `.env` contient :

```
EXPO_PUBLIC_SUPABASE_URL=your-supabase-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-key
EXPO_PUBLIC_DEEPSEEK_API_KEY=your-deepseek-key
EXPO_PUBLIC_DEEPSEEK_API_URL=https://api.deepseek.com/v1
```
