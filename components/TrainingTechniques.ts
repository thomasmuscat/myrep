// Types et fonctions pour les techniques d'entraînement avancées
import { Exercise } from './WorkoutStorage';

// Types de techniques d'entraînement
export enum TechniqueType {
  STANDARD = 'standard',        // Technique standard (séries normales)
  SUPERSET = 'superset',        // Super-set (2 exercices enchaînés sans repos)
  TRISET = 'triset',            // Tri-set (3 exercices enchaînés sans repos)
  GIANTSET = 'giantset',        // Giant-set (4+ exercices enchaînés sans repos)
  DROPSET = 'dropset',          // Drop-set (réduction du poids sans repos)
  RESTPAUSE = 'restpause',      // Rest-pause (courtes pauses entre les répétitions)
  PYRAMID = 'pyramid',          // Pyramide (augmentation progressive du poids, diminution des répétitions)
  REVERSE_PYRAMID = 'reverse_pyramid', // Pyramide inversée (diminution progressive du poids, augmentation des répétitions)
  CIRCUIT = 'circuit',          // Circuit training (enchaînement d'exercices avec peu de repos)
  EMOM = 'emom',                // Every Minute On the Minute
  AMRAP = 'amrap',              // As Many Reps As Possible
  TABATA = 'tabata'             // Tabata (20s d'effort, 10s de repos)
}

// Interface pour les techniques d'entraînement
export interface TrainingTechnique {
  id: string;
  type: TechniqueType;
  name: string;
  description: string;
  icon: string;
  color: string;
  requiresMultipleExercises: boolean;
  minExercises: number;
  maxExercises: number | null; // null signifie pas de limite
  restBetweenExercises: number; // en secondes
  restBetweenSets: number; // en secondes
  defaultSets: number;
  defaultReps: number;
  canAdjustWeight: boolean;
  canAdjustReps: boolean;
  canAdjustSets: boolean;
  canAdjustRest: boolean;
  weightAdjustment?: number; // pourcentage d'ajustement du poids entre les séries/exercices
  repsAdjustment?: number; // nombre d'ajustement des répétitions entre les séries/exercices
}

// Interface pour un groupe d'exercices liés par une technique
export interface ExerciseGroup {
  id: string;
  technique: TechniqueType;
  exercises: Exercise[];
  restBetweenExercises: number; // en secondes
  restAfterGroup: number; // en secondes
  sets: number;
  name?: string; // nom optionnel pour le groupe
}

// Liste des techniques d'entraînement disponibles
export const trainingTechniques: TrainingTechnique[] = [
  {
    id: 'standard',
    type: TechniqueType.STANDARD,
    name: 'Standard',
    description: 'Séries classiques avec repos entre chaque série',
    icon: 'dumbbell',
    color: '#648564',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: 1,
    restBetweenExercises: 0,
    restBetweenSets: 90,
    defaultSets: 3,
    defaultReps: 10,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'superset',
    type: TechniqueType.SUPERSET,
    name: 'Super-set',
    description: 'Enchaînez deux exercices sans repos entre eux, puis reposez-vous avant de recommencer',
    icon: 'repeat',
    color: '#FF9500',
    requiresMultipleExercises: true,
    minExercises: 2,
    maxExercises: 2,
    restBetweenExercises: 0,
    restBetweenSets: 90,
    defaultSets: 3,
    defaultReps: 10,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'triset',
    type: TechniqueType.TRISET,
    name: 'Tri-set',
    description: 'Enchaînez trois exercices sans repos entre eux, puis reposez-vous avant de recommencer',
    icon: 'repeat',
    color: '#FF3B30',
    requiresMultipleExercises: true,
    minExercises: 3,
    maxExercises: 3,
    restBetweenExercises: 0,
    restBetweenSets: 120,
    defaultSets: 3,
    defaultReps: 10,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'giantset',
    type: TechniqueType.GIANTSET,
    name: 'Giant-set',
    description: 'Enchaînez quatre exercices ou plus sans repos entre eux, puis reposez-vous avant de recommencer',
    icon: 'repeat',
    color: '#AF52DE',
    requiresMultipleExercises: true,
    minExercises: 4,
    maxExercises: null,
    restBetweenExercises: 0,
    restBetweenSets: 180,
    defaultSets: 3,
    defaultReps: 10,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'dropset',
    type: TechniqueType.DROPSET,
    name: 'Drop-set',
    description: 'Effectuez une série jusqu\'à l\'échec, puis réduisez immédiatement le poids et continuez sans repos',
    icon: 'trending-down',
    color: '#5AC8FA',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: 1,
    restBetweenExercises: 0,
    restBetweenSets: 120,
    defaultSets: 3,
    defaultReps: 8,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true,
    weightAdjustment: -20 // réduction de 20% du poids à chaque drop
  },
  {
    id: 'restpause',
    type: TechniqueType.RESTPAUSE,
    name: 'Rest-pause',
    description: 'Effectuez une série jusqu\'à l\'échec, reposez-vous 10-15 secondes, puis continuez avec le même poids',
    icon: 'pause',
    color: '#FFCC00',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: 1,
    restBetweenExercises: 15, // 15 secondes de repos entre les mini-séries
    restBetweenSets: 120,
    defaultSets: 3, // 3 mini-séries par série
    defaultReps: 8, // 8 répétitions par mini-série
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'pyramid',
    type: TechniqueType.PYRAMID,
    name: 'Pyramide',
    description: 'Augmentez progressivement le poids et diminuez les répétitions à chaque série',
    icon: 'triangle',
    color: '#34C759',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: 1,
    restBetweenExercises: 0,
    restBetweenSets: 90,
    defaultSets: 4,
    defaultReps: 12,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true,
    weightAdjustment: 10, // augmentation de 10% du poids à chaque série
    repsAdjustment: -2 // diminution de 2 répétitions à chaque série
  },
  {
    id: 'reverse_pyramid',
    type: TechniqueType.REVERSE_PYRAMID,
    name: 'Pyramide inversée',
    description: 'Commencez avec un poids lourd et peu de répétitions, puis diminuez le poids et augmentez les répétitions',
    icon: 'triangle',
    color: '#007AFF',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: 1,
    restBetweenExercises: 0,
    restBetweenSets: 90,
    defaultSets: 4,
    defaultReps: 6,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true,
    weightAdjustment: -10, // diminution de 10% du poids à chaque série
    repsAdjustment: 2 // augmentation de 2 répétitions à chaque série
  },
  {
    id: 'circuit',
    type: TechniqueType.CIRCUIT,
    name: 'Circuit',
    description: 'Enchaînez plusieurs exercices avec un temps de repos minimal entre chaque exercice',
    icon: 'refresh-cw',
    color: '#5856D6',
    requiresMultipleExercises: true,
    minExercises: 3,
    maxExercises: null,
    restBetweenExercises: 30,
    restBetweenSets: 120,
    defaultSets: 3,
    defaultReps: 12,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'emom',
    type: TechniqueType.EMOM,
    name: 'EMOM',
    description: 'Every Minute On the Minute - Effectuez un certain nombre de répétitions au début de chaque minute',
    icon: 'clock',
    color: '#FF2D55',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: null,
    restBetweenExercises: 0,
    restBetweenSets: 0, // Le repos est automatique (ce qui reste de la minute)
    defaultSets: 10, // 10 minutes
    defaultReps: 10,
    canAdjustWeight: true,
    canAdjustReps: true,
    canAdjustSets: true,
    canAdjustRest: false
  },
  {
    id: 'amrap',
    type: TechniqueType.AMRAP,
    name: 'AMRAP',
    description: 'As Many Reps As Possible - Effectuez autant de répétitions que possible dans un temps donné',
    icon: 'activity',
    color: '#FF9500',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: null,
    restBetweenExercises: 0,
    restBetweenSets: 120,
    defaultSets: 3, // 3 séries
    defaultReps: 0, // Autant que possible
    canAdjustWeight: true,
    canAdjustReps: false,
    canAdjustSets: true,
    canAdjustRest: true
  },
  {
    id: 'tabata',
    type: TechniqueType.TABATA,
    name: 'Tabata',
    description: '20 secondes d\'effort intense suivies de 10 secondes de repos, répétées 8 fois',
    icon: 'clock',
    color: '#FF3B30',
    requiresMultipleExercises: false,
    minExercises: 1,
    maxExercises: null,
    restBetweenExercises: 10, // 10 secondes de repos
    restBetweenSets: 60, // 1 minute de repos entre les cycles Tabata
    defaultSets: 8, // 8 intervalles
    defaultReps: 0, // Autant que possible en 20 secondes
    canAdjustWeight: true,
    canAdjustReps: false,
    canAdjustSets: false,
    canAdjustRest: false
  }
];

// Fonction pour obtenir une technique d'entraînement par son ID
export const getTechniqueById = (id: string): TrainingTechnique | undefined => {
  return trainingTechniques.find(technique => technique.id === id);
};

// Fonction pour obtenir une technique d'entraînement par son type
export const getTechniqueByType = (type: TechniqueType): TrainingTechnique | undefined => {
  return trainingTechniques.find(technique => technique.type === type);
};

// Fonction pour obtenir les techniques d'entraînement compatibles avec un nombre d'exercices donné
export const getCompatibleTechniques = (exerciseCount: number): TrainingTechnique[] => {
  return trainingTechniques.filter(technique => 
    exerciseCount >= technique.minExercises && 
    (technique.maxExercises === null || exerciseCount <= technique.maxExercises)
  );
};

// Fonction pour créer un groupe d'exercices avec une technique spécifique
export const createExerciseGroup = (
  technique: TechniqueType,
  exercises: Exercise[],
  sets?: number,
  restBetweenExercises?: number,
  restAfterGroup?: number
): ExerciseGroup => {
  const techniqueInfo = getTechniqueByType(technique) || trainingTechniques[0];
  
  return {
    id: Date.now().toString(),
    technique,
    exercises,
    sets: sets || techniqueInfo.defaultSets,
    restBetweenExercises: restBetweenExercises || techniqueInfo.restBetweenExercises,
    restAfterGroup: restAfterGroup || techniqueInfo.restBetweenSets
  };
};

// Fonction pour calculer la durée estimée d'un groupe d'exercices
export const calculateGroupDuration = (group: ExerciseGroup): number => {
  const techniqueInfo = getTechniqueByType(group.technique) || trainingTechniques[0];
  let totalDuration = 0;
  
  // Temps pour chaque répétition (en secondes)
  const timePerRep = 3;
  
  switch (group.technique) {
    case TechniqueType.STANDARD:
      // Pour chaque série: temps des répétitions + temps de repos
      const exercise = group.exercises[0];
      totalDuration = group.sets * (exercise.reps * timePerRep + exercise.restTime);
      break;
      
    case TechniqueType.SUPERSET:
    case TechniqueType.TRISET:
    case TechniqueType.GIANTSET:
    case TechniqueType.CIRCUIT:
      // Pour chaque série: temps des répétitions de tous les exercices + temps de repos entre exercices + repos final
      for (let i = 0; i < group.sets; i++) {
        for (let j = 0; j < group.exercises.length; j++) {
          const exercise = group.exercises[j];
          totalDuration += exercise.reps * timePerRep;
          
          // Ajouter le repos entre exercices (sauf après le dernier exercice)
          if (j < group.exercises.length - 1) {
            totalDuration += group.restBetweenExercises;
          }
        }
        
        // Ajouter le repos après la série (sauf après la dernière série)
        if (i < group.sets - 1) {
          totalDuration += group.restAfterGroup;
        }
      }
      break;
      
    case TechniqueType.DROPSET:
      // Pour chaque série: temps des répétitions pour chaque drop + repos final
      const dropExercise = group.exercises[0];
      // Supposons 3 drops par série
      const dropsPerSet = 3;
      for (let i = 0; i < group.sets; i++) {
        for (let j = 0; j < dropsPerSet; j++) {
          // Diminution progressive des répétitions pour chaque drop
          const reps = j === 0 ? dropExercise.reps : Math.floor(dropExercise.reps * 0.7);
          totalDuration += reps * timePerRep;
        }
        
        // Ajouter le repos après la série (sauf après la dernière série)
        if (i < group.sets - 1) {
          totalDuration += group.restAfterGroup;
        }
      }
      break;
      
    case TechniqueType.RESTPAUSE:
      // Pour chaque série: temps des répétitions pour chaque mini-série + repos entre mini-séries + repos final
      const rpExercise = group.exercises[0];
      // Supposons 3 mini-séries par série
      const miniSetsPerSet = 3;
      for (let i = 0; i < group.sets; i++) {
        for (let j = 0; j < miniSetsPerSet; j++) {
          // Diminution progressive des répétitions pour chaque mini-série
          const reps = j === 0 ? rpExercise.reps : Math.floor(rpExercise.reps * 0.6);
          totalDuration += reps * timePerRep;
          
          // Ajouter le repos entre mini-séries (sauf après la dernière mini-série)
          if (j < miniSetsPerSet - 1) {
            totalDuration += group.restBetweenExercises;
          }
        }
        
        // Ajouter le repos après la série (sauf après la dernière série)
        if (i < group.sets - 1) {
          totalDuration += group.restAfterGroup;
        }
      }
      break;
      
    case TechniqueType.PYRAMID:
    case TechniqueType.REVERSE_PYRAMID:
      // Pour chaque série: temps des répétitions + temps de repos
      const pyramidExercise = group.exercises[0];
      for (let i = 0; i < group.sets; i++) {
        // Ajustement des répétitions en fonction de la série
        const repsAdjustment = techniqueInfo.repsAdjustment || 0;
        const reps = Math.max(1, pyramidExercise.reps + (i * repsAdjustment));
        
        totalDuration += reps * timePerRep;
        
        // Ajouter le repos après la série (sauf après la dernière série)
        if (i < group.sets - 1) {
          totalDuration += group.restAfterGroup;
        }
      }
      break;
      
    case TechniqueType.EMOM:
      // Chaque série est une minute
      totalDuration = group.sets * 60;
      break;
      
    case TechniqueType.AMRAP:
      // Pour chaque série: temps fixe + temps de repos
      const amrapDuration = 60; // 1 minute par série AMRAP
      totalDuration = group.sets * (amrapDuration + group.restAfterGroup);
      break;
      
    case TechniqueType.TABATA:
      // 8 intervalles de 20 secondes d'effort et 10 secondes de repos
      const tabataIntervals = 8;
      const tabataWork = 20;
      const tabataRest = 10;
      totalDuration = group.sets * tabataIntervals * (tabataWork + tabataRest);
      break;
      
    default:
      // Calcul par défaut
      for (const exercise of group.exercises) {
        totalDuration += group.sets * (exercise.reps * timePerRep + exercise.restTime);
      }
  }
  
  return Math.ceil(totalDuration / 60); // Convertir en minutes
};

// Fonction pour générer une description textuelle d'un groupe d'exercices
export const getGroupDescription = (group: ExerciseGroup): string => {
  const techniqueInfo = getTechniqueByType(group.technique) || trainingTechniques[0];
  
  switch (group.technique) {
    case TechniqueType.STANDARD:
      return `${group.sets} séries de ${group.exercises[0].reps} répétitions avec ${group.exercises[0].restTime}s de repos`;
      
    case TechniqueType.SUPERSET:
      return `${group.sets} séries de super-set: ${group.exercises.map(e => e.name).join(' + ')} avec ${group.restAfterGroup}s de repos entre les séries`;
      
    case TechniqueType.TRISET:
      return `${group.sets} séries de tri-set: ${group.exercises.map(e => e.name).join(' + ')} avec ${group.restAfterGroup}s de repos entre les séries`;
      
    case TechniqueType.GIANTSET:
      return `${group.sets} séries de giant-set: ${group.exercises.map(e => e.name).join(' + ')} avec ${group.restAfterGroup}s de repos entre les séries`;
      
    case TechniqueType.DROPSET:
      return `${group.sets} séries de drop-set sur ${group.exercises[0].name} avec ${group.restAfterGroup}s de repos entre les séries`;
      
    case TechniqueType.RESTPAUSE:
      return `${group.sets} séries de rest-pause sur ${group.exercises[0].name} avec ${group.restBetweenExercises}s entre les mini-séries et ${group.restAfterGroup}s entre les séries`;
      
    case TechniqueType.PYRAMID:
      return `${group.sets} séries en pyramide sur ${group.exercises[0].name} (augmentation progressive du poids)`;
      
    case TechniqueType.REVERSE_PYRAMID:
      return `${group.sets} séries en pyramide inversée sur ${group.exercises[0].name} (diminution progressive du poids)`;
      
    case TechniqueType.CIRCUIT:
      return `${group.sets} tours de circuit: ${group.exercises.map(e => e.name).join(' → ')} avec ${group.restBetweenExercises}s entre les exercices et ${group.restAfterGroup}s entre les tours`;
      
    case TechniqueType.EMOM:
      return `${group.sets} minutes d'EMOM sur ${group.exercises.map(e => e.name).join(', ')}`;
      
    case TechniqueType.AMRAP:
      return `${group.sets} séries d'AMRAP de 60 secondes sur ${group.exercises.map(e => e.name).join(', ')}`;
      
    case TechniqueType.TABATA:
      return `${group.sets} séries de Tabata (8 x 20s/10s) sur ${group.exercises.map(e => e.name).join(', ')}`;
      
    default:
      return techniqueInfo.description;
  }
};

// Fonction pour ajuster les poids et répétitions en fonction de la technique
export const adjustExerciseParameters = (
  exercise: Exercise,
  technique: TechniqueType,
  setIndex: number,
  exerciseIndex: number
): Exercise => {
  const techniqueInfo = getTechniqueByType(technique) || trainingTechniques[0];
  const adjustedExercise = { ...exercise };
  
  switch (technique) {
    case TechniqueType.DROPSET:
      // Réduire le poids pour chaque drop
      if (setIndex > 0) {
        const weightReduction = techniqueInfo.weightAdjustment || -20;
        adjustedExercise.weight = Math.max(0, exercise.weight * (1 + weightReduction / 100));
      }
      break;
      
    case TechniqueType.PYRAMID:
      // Augmenter le poids et diminuer les répétitions à chaque série
      if (setIndex > 0) {
        const weightAdjustment = techniqueInfo.weightAdjustment || 10;
        const repsAdjustment = techniqueInfo.repsAdjustment || -2;
        
        adjustedExercise.weight = exercise.weight * (1 + (setIndex * weightAdjustment / 100));
        adjustedExercise.reps = Math.max(1, exercise.reps + (setIndex * repsAdjustment));
      }
      break;
      
    case TechniqueType.REVERSE_PYRAMID:
      // Diminuer le poids et augmenter les répétitions à chaque série
      if (setIndex > 0) {
        const weightAdjustment = techniqueInfo.weightAdjustment || -10;
        const repsAdjustment = techniqueInfo.repsAdjustment || 2;
        
        adjustedExercise.weight = exercise.weight * (1 + (setIndex * weightAdjustment / 100));
        adjustedExercise.reps = Math.max(1, exercise.reps + (setIndex * repsAdjustment));
      }
      break;
      
    case TechniqueType.RESTPAUSE:
      // Diminuer les répétitions pour chaque mini-série
      if (setIndex > 0) {
        adjustedExercise.reps = Math.max(1, Math.floor(exercise.reps * 0.6));
      }
      break;
      
    default:
      // Pas d'ajustement pour les autres techniques
      break;
  }
  
  return adjustedExercise;
};