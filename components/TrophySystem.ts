import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './SupabaseClient';
import { getWorkoutHistory, WorkoutHistory } from './WorkoutStorage';
import { getTrophyIconUrl, TrophyCategory, TrophyTier } from './TrophyIcons';

// Interface pour les conditions de déverrouillage des trophées
export interface TrophyCondition {
  type: 'count' | 'value' | 'streak' | 'time';
  target: number;
  metric: string;
}

// Interface pour les trophées
export interface Trophy {
  id: string;
  name: string;
  description: string;
  category: TrophyCategory;
  tier: TrophyTier;
  condition: TrophyCondition;
  imageUrl: string;
  isUnlocked: boolean;
  progress: number;
  unlockedAt?: string;
}

// Interface pour les trophées récents
export interface RecentTrophy extends Trophy {
  unlockedAt: string;
}

// Clés pour le stockage des trophées
const TROPHIES_KEY = 'myRep_trophies';
const RECENT_TROPHIES_KEY = 'myRep_recent_trophies';

// Fonction pour obtenir les clés de stockage spécifiques à l'utilisateur
const getUserStorageKey = async (baseKey: string): Promise<string> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    console.warn('Aucun utilisateur connecté, utilisation de la clé par défaut');
    return baseKey;
  }
  return `${baseKey}_${user.id}`;
};

// Données des trophées disponibles
export const trophiesData: Omit<Trophy, 'isUnlocked' | 'progress' | 'unlockedAt'>[] = [
  // Trophées de progression
  {
    id: 'progression_1',
    name: 'Premier pas',
    description: 'Effectuer sa première séance d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.BRONZE,
    condition: { type: 'count', target: 1, metric: 'workouts' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PROGRESSION, TrophyTier.BRONZE)
  },
  {
    id: 'progression_2',
    name: 'Régulier',
    description: 'Effectuer 10 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.SILVER,
    condition: { type: 'count', target: 10, metric: 'workouts' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PROGRESSION, TrophyTier.SILVER)
  },
  {
    id: 'progression_3',
    name: 'Dévoué',
    description: 'Effectuer 50 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.GOLD,
    condition: { type: 'count', target: 50, metric: 'workouts' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PROGRESSION, TrophyTier.GOLD)
  },
  {
    id: 'progression_4',
    name: 'Athlète accompli',
    description: 'Effectuer 100 séances d\'entraînement',
    category: TrophyCategory.PROGRESSION,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'count', target: 100, metric: 'workouts' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PROGRESSION, TrophyTier.PLATINUM)
  },
  
  // Trophées de répétitions
  {
    id: 'reps_1',
    name: '1K Répétitions',
    description: 'Effectuer 1 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.BRONZE,
    condition: { type: 'count', target: 1000, metric: 'reps' },
    imageUrl: getTrophyIconUrl(TrophyCategory.REPETITIONS, TrophyTier.BRONZE)
  },
  {
    id: 'reps_2',
    name: '5K Répétitions',
    description: 'Effectuer 5 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.SILVER,
    condition: { type: 'count', target: 5000, metric: 'reps' },
    imageUrl: getTrophyIconUrl(TrophyCategory.REPETITIONS, TrophyTier.SILVER)
  },
  {
    id: 'reps_3',
    name: '10K Répétitions',
    description: 'Effectuer 10 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.GOLD,
    condition: { type: 'count', target: 10000, metric: 'reps' },
    imageUrl: getTrophyIconUrl(TrophyCategory.REPETITIONS, TrophyTier.GOLD)
  },
  {
    id: 'reps_4',
    name: '50K Répétitions',
    description: 'Effectuer 50 000 répétitions au total',
    category: TrophyCategory.REPETITIONS,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'count', target: 50000, metric: 'reps' },
    imageUrl: getTrophyIconUrl(TrophyCategory.REPETITIONS, TrophyTier.PLATINUM)
  },
  
  // Trophées de performance
  {
    id: 'performance_1',
    name: 'Défi 50 kg',
    description: 'Soulever 50 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.BRONZE,
    condition: { type: 'value', target: 50, metric: 'weight' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PERFORMANCE, TrophyTier.BRONZE)
  },
  {
    id: 'performance_2',
    name: 'Défi 100 kg',
    description: 'Soulever 100 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.SILVER,
    condition: { type: 'value', target: 100, metric: 'weight' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PERFORMANCE, TrophyTier.SILVER)
  },
  {
    id: 'performance_3',
    name: 'Défi 150 kg',
    description: 'Soulever 150 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.GOLD,
    condition: { type: 'value', target: 150, metric: 'weight' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PERFORMANCE, TrophyTier.GOLD)
  },
  {
    id: 'performance_4',
    name: 'Défi 200 kg',
    description: 'Soulever 200 kg sur un exercice',
    category: TrophyCategory.PERFORMANCE,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'value', target: 200, metric: 'weight' },
    imageUrl: getTrophyIconUrl(TrophyCategory.PERFORMANCE, TrophyTier.PLATINUM)
  },
  
  // Trophées de consistance
  {
    id: 'consistance_1',
    name: 'Régulier',
    description: 'S\'entraîner 3 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.BRONZE,
    condition: { type: 'streak', target: 3, metric: 'days' },
    imageUrl: getTrophyIconUrl(TrophyCategory.CONSISTANCE, TrophyTier.BRONZE)
  },
  {
    id: 'consistance_2',
    name: 'Déterminé',
    description: 'S\'entraîner 7 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.SILVER,
    condition: { type: 'streak', target: 7, metric: 'days' },
    imageUrl: getTrophyIconUrl(TrophyCategory.CONSISTANCE, TrophyTier.SILVER)
  },
  {
    id: 'consistance_3',
    name: 'Infatigable',
    description: 'S\'entraîner 14 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.GOLD,
    condition: { type: 'streak', target: 14, metric: 'days' },
    imageUrl: getTrophyIconUrl(TrophyCategory.CONSISTANCE, TrophyTier.GOLD)
  },
  {
    id: 'consistance_4',
    name: 'Machine',
    description: 'S\'entraîner 30 jours de suite',
    category: TrophyCategory.CONSISTANCE,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'streak', target: 30, metric: 'days' },
    imageUrl: getTrophyIconUrl(TrophyCategory.CONSISTANCE, TrophyTier.PLATINUM)
  },
  
  // Trophées de temps
  {
    id: 'temps_1',
    name: 'Échauffement',
    description: 'Passer 60 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.BRONZE,
    condition: { type: 'time', target: 60, metric: 'minutes' },
    imageUrl: getTrophyIconUrl(TrophyCategory.TEMPS, TrophyTier.BRONZE)
  },
  {
    id: 'temps_2',
    name: 'Endurant',
    description: 'Passer 300 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.SILVER,
    condition: { type: 'time', target: 300, metric: 'minutes' },
    imageUrl: getTrophyIconUrl(TrophyCategory.TEMPS, TrophyTier.SILVER)
  },
  {
    id: 'temps_3',
    name: 'Marathonien',
    description: 'Passer 1 000 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.GOLD,
    condition: { type: 'time', target: 1000, metric: 'minutes' },
    imageUrl: getTrophyIconUrl(TrophyCategory.TEMPS, TrophyTier.GOLD)
  },
  {
    id: 'temps_4',
    name: 'Légende',
    description: 'Passer 5 000 minutes à s\'entraîner',
    category: TrophyCategory.TEMPS,
    tier: TrophyTier.PLATINUM,
    condition: { type: 'time', target: 5000, metric: 'minutes' },
    imageUrl: getTrophyIconUrl(TrophyCategory.TEMPS, TrophyTier.PLATINUM)
  }
];

// Initialiser les trophées pour un nouvel utilisateur
export const initializeTrophies = async (): Promise<void> => {
  try {
    const userKey = await getUserStorageKey(TROPHIES_KEY);
    const existingTrophiesJson = await AsyncStorage.getItem(userKey);
    
    if (!existingTrophiesJson) {
      // Initialiser tous les trophées comme non débloqués
      const initialTrophies: Trophy[] = trophiesData.map(trophy => ({
        ...trophy,
        isUnlocked: false,
        progress: 0
      }));
      
      await AsyncStorage.setItem(userKey, JSON.stringify(initialTrophies));
      console.log('Trophées initialisés pour le nouvel utilisateur');
    }
  } catch (error) {
    console.error('Erreur lors de l\'initialisation des trophées:', error);
  }
};

// Obtenir tous les trophées de l'utilisateur
export const getUserTrophies = async (): Promise<Trophy[]> => {
  try {
    const userKey = await getUserStorageKey(TROPHIES_KEY);
    const trophiesJson = await AsyncStorage.getItem(userKey);
    
    if (trophiesJson) {
      return JSON.parse(trophiesJson);
    }
    
    // Si aucun trophée n'est trouvé, initialiser les trophées
    await initializeTrophies();
    
    // Récupérer les trophées initialisés
    const initializedTrophiesJson = await AsyncStorage.getItem(userKey);
    return initializedTrophiesJson ? JSON.parse(initializedTrophiesJson) : [];
  } catch (error) {
    console.error('Erreur lors de la récupération des trophées:', error);
    return [];
  }
};

// Obtenir les trophées débloqués
export const getUnlockedTrophies = async (): Promise<Trophy[]> => {
  try {
    const trophies = await getUserTrophies();
    return trophies.filter(trophy => trophy.isUnlocked);
  } catch (error) {
    console.error('Erreur lors de la récupération des trophées débloqués:', error);
    return [];
  }
};

// Obtenir les trophées en progression (non débloqués mais avec une progression > 0)
export const getInProgressTrophies = async (): Promise<Trophy[]> => {
  try {
    const trophies = await getUserTrophies();
    return trophies.filter(trophy => !trophy.isUnlocked && trophy.progress > 0);
  } catch (error) {
    console.error('Erreur lors de la récupération des trophées en progression:', error);
    return [];
  }
};

// Obtenir les trophées récemment débloqués
export const getRecentTrophies = async (limit: number = 5): Promise<RecentTrophy[]> => {
  try {
    const userKey = await getUserStorageKey(RECENT_TROPHIES_KEY);
    const recentTrophiesJson = await AsyncStorage.getItem(userKey);
    
    if (recentTrophiesJson) {
      const recentTrophies: RecentTrophy[] = JSON.parse(recentTrophiesJson);
      
      // Trier par date de déverrouillage (plus récent en premier)
      return recentTrophies
        .sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime())
        .slice(0, limit);
    }
    
    return [];
  } catch (error) {
    console.error('Erreur lors de la récupération des trophées récents:', error);
    return [];
  }
};

// Mettre à jour la progression d'un trophée
export const updateTrophyProgress = async (trophyId: string, newProgress: number): Promise<void> => {
  try {
    const userKey = await getUserStorageKey(TROPHIES_KEY);
    const trophiesJson = await AsyncStorage.getItem(userKey);
    
    if (trophiesJson) {
      const trophies: Trophy[] = JSON.parse(trophiesJson);
      
      // Trouver le trophée à mettre à jour
      const trophyIndex = trophies.findIndex(t => t.id === trophyId);
      
      if (trophyIndex !== -1) {
        const trophy = trophies[trophyIndex];
        
        // Mettre à jour la progression
        trophy.progress = newProgress;
        
        // Vérifier si le trophée est débloqué
        if (!trophy.isUnlocked && newProgress >= trophy.condition.target) {
          trophy.isUnlocked = true;
          trophy.unlockedAt = new Date().toISOString();
          
          // Ajouter aux trophées récents
          await addToRecentTrophies(trophy as RecentTrophy);
        }
        
        // Mettre à jour la liste des trophées
        trophies[trophyIndex] = trophy;
        await AsyncStorage.setItem(userKey, JSON.stringify(trophies));
      }
    }
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la progression du trophée:', error);
  }
};

// Ajouter un trophée aux trophées récents
export const addToRecentTrophies = async (trophy: RecentTrophy): Promise<void> => {
  try {
    const userKey = await getUserStorageKey(RECENT_TROPHIES_KEY);
    const recentTrophiesJson = await AsyncStorage.getItem(userKey);
    
    let recentTrophies: RecentTrophy[] = [];
    
    if (recentTrophiesJson) {
      recentTrophies = JSON.parse(recentTrophiesJson);
    }
    
    // Vérifier si le trophée est déjà dans la liste
    const existingIndex = recentTrophies.findIndex(t => t.id === trophy.id);
    
    if (existingIndex !== -1) {
      // Mettre à jour le trophée existant
      recentTrophies[existingIndex] = trophy;
    } else {
      // Ajouter le nouveau trophée
      recentTrophies.push(trophy);
    }
    
    // Limiter la liste à 10 trophées récents
    if (recentTrophies.length > 10) {
      // Trier par date de déverrouillage (plus récent en premier)
      recentTrophies.sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime());
      
      // Garder seulement les 10 plus récents
      recentTrophies = recentTrophies.slice(0, 10);
    }
    
    await AsyncStorage.setItem(userKey, JSON.stringify(recentTrophies));
  } catch (error) {
    console.error('Erreur lors de l\'ajout aux trophées récents:', error);
  }
};

// Vérifier et mettre à jour les trophées en fonction de l'historique des séances
export const checkAndUpdateTrophies = async (): Promise<void> => {
  try {
    // Initialiser les trophées si nécessaire
    await initializeTrophies();
    
    // Récupérer l'historique des séances
    const history = await getWorkoutHistory();
    
    // Récupérer les trophées actuels
    const trophies = await getUserTrophies();
    
    // Calculer les statistiques pour les trophées
    const stats = calculateTrophyStats(history);
    
    // Mettre à jour la progression de chaque trophée
    for (const trophy of trophies) {
      let newProgress = 0;
      
      switch (trophy.condition.metric) {
        case 'workouts':
          newProgress = stats.totalWorkouts;
          break;
        case 'reps':
          newProgress = stats.totalReps;
          break;
        case 'weight':
          newProgress = stats.maxWeight;
          break;
        case 'days':
          newProgress = stats.maxStreak;
          break;
        case 'minutes':
          newProgress = stats.totalDuration;
          break;
        default:
          newProgress = trophy.progress;
      }
      
      // Mettre à jour la progression si elle a changé
      if (newProgress !== trophy.progress) {
        await updateTrophyProgress(trophy.id, newProgress);
      }
    }
    
    // Pour les tests, débloquer quelques trophées
    const userKey = await getUserStorageKey(RECENT_TROPHIES_KEY);
    const recentTrophiesJson = await AsyncStorage.getItem(userKey);
    
    if (!recentTrophiesJson) {
      // Débloquer quelques trophées pour les tests
      const testTrophies: RecentTrophy[] = [
        {
          ...trophiesData.find(t => t.id === 'reps_3')!, // 10K Répétitions
          isUnlocked: true,
          progress: 10000,
          unlockedAt: new Date().toISOString()
        },
        {
          ...trophiesData.find(t => t.id === 'performance_2')!, // Défi 100 kg
          isUnlocked: true,
          progress: 100,
          unlockedAt: new Date(Date.now() - 86400000).toISOString() // Hier
        }
      ];
      
      await AsyncStorage.setItem(userKey, JSON.stringify(testTrophies));
    }
  } catch (error) {
    console.error('Erreur lors de la vérification et de la mise à jour des trophées:', error);
  }
};

// Calculer les statistiques pour les trophées
const calculateTrophyStats = (history: WorkoutHistory[]) => {
  // Nombre total de séances
  const totalWorkouts = history.length;
  
  // Nombre total de répétitions
  let totalReps = 0;
  
  // Poids maximum soulevé
  let maxWeight = 0;
  
  // Durée totale d'entraînement
  let totalDuration = 0;
  
  // Calculer les statistiques à partir de l'historique
  history.forEach(entry => {
    // Ajouter la durée
    totalDuration += entry.duration;
    
    // Calculer les répétitions et le poids maximum
    entry.exercises.forEach(exercise => {
      // Répétitions totales pour cet exercice
      const exerciseReps = exercise.sets * exercise.reps;
      totalReps += exerciseReps;
      
      // Vérifier si c'est le poids maximum
      if (exercise.weight > maxWeight) {
        maxWeight = exercise.weight;
      }
    });
  });
  
  // Calculer la série maximale de jours consécutifs
  const maxStreak = calculateMaxStreak(history);
  
  return {
    totalWorkouts,
    totalReps,
    maxWeight,
    totalDuration,
    maxStreak
  };
};

// Calculer la série maximale de jours consécutifs
const calculateMaxStreak = (history: WorkoutHistory[]): number => {
  if (history.length === 0) return 0;
  
  // Trier l'historique par date
  const sortedHistory = [...history].sort((a, b) => 
    new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  
  // Convertir les dates en objets Date et les regrouper par jour
  const workoutDays = new Set<string>();
  
  sortedHistory.forEach(entry => {
    const date = new Date(entry.date);
    const dateString = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    workoutDays.add(dateString);
  });
  
  // Convertir en tableau de dates
  const days = Array.from(workoutDays).map(dateStr => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  }).sort((a, b) => a.getTime() - b.getTime());
  
  // Calculer la série maximale
  let currentStreak = 1;
  let maxStreak = 1;
  
  for (let i = 1; i < days.length; i++) {
    const prevDay = days[i - 1];
    const currentDay = days[i];
    
    // Vérifier si les jours sont consécutifs
    const diffTime = currentDay.getTime() - prevDay.getTime();
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    
    if (diffDays === 1) {
      // Jours consécutifs
      currentStreak++;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else {
      // Série interrompue
      currentStreak = 1;
    }
  }
  
  return maxStreak;
};