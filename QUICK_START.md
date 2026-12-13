# Guide de Démarrage Rapide - Système de Coaching IA

## ✅ Ce qui a été implémenté

### 1. Base de Données (Supabase)
- ✅ Table `subscription_tiers` pour gérer les 3 niveaux d'abonnement
- ✅ Colonnes ajoutées à `exercise_logs` : amplitude, temps d'exécution, ajustements IA
- ✅ Colonnes ajoutées à `workout_sessions` : notes IA, score de performance, résumé
- ✅ Table `performance_metrics` pour analytics agrégées

### 2. Services Backend

#### ✅ AICoachingService
Orchestration de toutes les fonctionnalités IA :
- Création de programmes basés sur l'historique
- Ajustements en temps réel
- Récapitulatifs de séance

#### ✅ PerformanceAnalyticsService
Analyse des données utilisateur :
- Performance sur 30 jours
- Historique par exercice
- Tendances (progression/baisse/stable)

#### ✅ SubscriptionService
Gestion des abonnements :
- 3 niveaux : Basic, Intermediate, Premium
- Vérification des fonctionnalités disponibles

### 3. Composants UI

#### ✅ RealtimeCoachingPanel
Modal de coaching pendant la séance :
- Analyse la performance entre les séries
- Suggère des ajustements (poids, reps)
- Messages d'encouragement

#### ✅ SessionSummaryModal
Récapitulatif de fin de séance :
- Score de performance (0-100)
- Points forts / À améliorer
- Moments forts
- Recommandations

#### ✅ SubscriptionCard
Affichage de l'abonnement dans le profil :
- Fonctionnalités disponibles
- Comparaison des niveaux
- Bouton d'upgrade

### 4. Écran AI Coach (Amélioré)
- ✅ Intégration des données de performance
- ✅ Vérification du niveau d'abonnement
- ✅ Création de programmes adaptés
- ✅ Sauvegarde dans Supabase

## 🚀 Comment Utiliser

### Étape 1 : Créer un Abonnement de Test

```typescript
import SubscriptionService from './components/SubscriptionService';

// Créer un abonnement Premium pour tester
await SubscriptionService.getInstance().createSubscription(
  userId,
  'premium',
  new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 jours
);
```

### Étape 2 : Tester la Création de Programme

1. Allez dans l'écran "Coach IA"
2. Tapez : "Crée-moi un programme haut du corps intense"
3. L'IA analysera vos performances passées
4. Elle génèrera un programme adapté
5. Vous pouvez l'enregistrer ou le démarrer

### Étape 3 : Tester le Coaching Temps Réel

Pour intégrer dans votre écran de workout :

```typescript
import RealtimeCoachingPanel from '../../components/RealtimeCoachingPanel';

// Dans votre écran workout
const [showCoaching, setShowCoaching] = useState(false);

// Après chaque série, si l'utilisateur a du mal
const onSetComplete = (repsCompleted, repsPlanned) => {
  if (repsCompleted < repsPlanned * 0.8) {
    setShowCoaching(true);
  }
};

// Dans le render
<RealtimeCoachingPanel
  visible={showCoaching}
  userId={userId}
  exerciseName="Développé couché"
  currentSet={currentSet}
  totalSets={4}
  plannedReps={10}
  actualReps={7}
  plannedWeight={60}
  actualWeight={60}
  onClose={() => setShowCoaching(false)}
  onApplyAdjustment={(adjustment) => {
    if (adjustment.newWeight) {
      setWeight(adjustment.newWeight);
    }
  }}
/>
```

### Étape 4 : Tester le Récapitulatif

À la fin de la séance :

```typescript
import SessionSummaryModal from '../../components/SessionSummaryModal';

<SessionSummaryModal
  visible={showSummary}
  userId={userId}
  workoutName="Upper Body"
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
    }
  ]}
  onClose={() => setShowSummary(false)}
/>
```

## 📊 Niveaux d'Abonnement

### 🆓 Basic (Gratuit)
- Compteur de répétitions
- Bibliothèque d'exercices

### 💎 Intermediate (9.99€/mois)
- ✅ **Création de programmes par IA**
- ✅ **Analyses de performance**
- ✅ Exercices personnalisés
- ✅ Historique détaillé

### 👑 Premium (19.99€/mois)
- ✅ **Coaching en temps réel**
- ✅ **Planning hebdo/mensuel**
- ✅ Toutes les fonctionnalités
- ✅ Support prioritaire

## 🔧 Configuration Requise

### Variables d'Environnement

Vérifiez votre fichier `.env` :

```env
EXPO_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=xxxxx
EXPO_PUBLIC_DEEPSEEK_API_KEY=sk-xxxxx
EXPO_PUBLIC_DEEPSEEK_API_URL=https://api.deepseek.com/v1
```

### Configuration app.config.js

Ajoutez dans `app.config.js` :

```javascript
extra: {
  DEEPSEEK_API_KEY: process.env.EXPO_PUBLIC_DEEPSEEK_API_KEY,
  DEEPSEEK_API_URL: process.env.EXPO_PUBLIC_DEEPSEEK_API_URL
}
```

## 📱 Intégration dans le Profil

Pour afficher l'abonnement dans le profil utilisateur :

```typescript
import SubscriptionCard from '../../components/SubscriptionCard';
import SubscriptionService from '../../components/SubscriptionService';

const [subscription, setSubscription] = useState(null);

useEffect(() => {
  const loadSubscription = async () => {
    const sub = await SubscriptionService.getInstance().getUserSubscription(userId);
    setSubscription(sub);
  };
  loadSubscription();
}, []);

return (
  <View>
    {subscription && (
      <SubscriptionCard
        subscription={subscription}
        onUpgrade={() => router.push('/subscription/upgrade')}
      />
    )}
  </View>
);
```

## 🎯 Formats de Réponse IA

### Programme d'Entraînement

```json
{
  "name": "Programme Upper Body",
  "description": "Programme intense haut du corps",
  "duration": 45,
  "category": "Force",
  "exercises": [
    {
      "name": "Développé couché",
      "sets": 4,
      "reps": 10,
      "weight": 65,
      "restTime": 90,
      "notes": "Augmentation de 5kg"
    }
  ]
}
```

### Ajustement Temps Réel

```json
{
  "action": "reduce_weight",
  "recommendation": "Réduis à 55kg",
  "newWeight": 55,
  "encouragement": "Mieux vaut réduire et bien exécuter !"
}
```

### Récapitulatif de Séance

```json
{
  "performanceScore": 85,
  "overallFeedback": "Excellente séance !",
  "strengths": ["Force constante", "Bonne technique"],
  "improvements": ["Augmenter amplitude"],
  "nextSessionRecommendations": "Augmente de 2.5kg",
  "highlights": [
    {
      "exercise": "Développé couché",
      "achievement": "Nouveau record !"
    }
  ]
}
```

## 🔍 Debugging

### Vérifier l'Abonnement

```typescript
const subscription = await SubscriptionService.getInstance().getUserSubscription(userId);
console.log('Tier:', subscription.tier);
console.log('Can use AI:', subscription.features.aiWorkoutCreation);
console.log('Can use realtime:', subscription.features.realtimeCoaching);
```

### Vérifier les Performances

```typescript
const perf = await PerformanceAnalyticsService.getInstance()
  .getUserPerformanceData(userId, 30);

console.log('Total workouts:', perf.total_workouts);
console.log('Total volume:', perf.total_volume_last_30_days);
console.log('Exercises:', perf.exercise_metrics.length);
```

### Tester l'IA

```typescript
const aiService = AICoachingService.getInstance();

const response = await aiService.createWorkout({
  userMessage: "Programme jambes débutant",
  userId: userId
});

console.log('Workout:', response.workout);
```

## ⚠️ Points Importants

1. **L'IA nécessite des données**
   - Plus l'utilisateur a d'historique, meilleur sera le coaching
   - Encouragez l'enregistrement précis des séances

2. **Coût de l'API**
   - Chaque requête IA consomme des tokens
   - Limitez le coaching temps réel aux Premium
   - Utilisez des fallbacks si l'API échoue

3. **Performance**
   - Les analyses IA peuvent prendre 1-3 secondes
   - Affichez toujours un loader
   - Cachez les résultats si possible

4. **Abonnements**
   - Créez toujours un abonnement "basic" pour nouveaux users
   - Vérifiez la date d'expiration
   - Gérez les upgrades/downgrades

## 📚 Documentation Complète

Pour plus de détails, consultez `AI_COACHING_SYSTEM.md`

## 🐛 Problèmes Courants

### "Cette fonctionnalité nécessite un abonnement Premium"
→ Créez un abonnement de test avec `createSubscription()`

### L'IA ne répond pas
→ Vérifiez votre clé API DeepSeek dans `.env`

### Pas de données de performance
→ Enregistrez quelques séances avec `logExercise()`

### Le coaching temps réel ne s'affiche pas
→ Vérifiez que l'utilisateur a un abonnement Premium

## 🎉 C'est Prêt !

Le système est entièrement fonctionnel. Testez avec différents scénarios :

1. ✅ Créer des programmes adaptés
2. ✅ Recevoir des ajustements en temps réel
3. ✅ Obtenir des récapitulatifs détaillés
4. ✅ Voir la progression dans le temps

Bon coaching ! 💪
