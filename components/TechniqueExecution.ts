import { Exercise } from './WorkoutStorage';
import { TechniqueType } from './TrainingTechniques';

export interface ExerciseWithSubIndex {
  exercise: Exercise;
  subExerciseIndex: number;
  isLinkedExercise: boolean;
}

export function getExerciseWithTechnique(
  exercise: Exercise,
  subExerciseIndex: number
): ExerciseWithSubIndex {
  const technique = exercise.techniqueType || TechniqueType.STANDARD;

  switch (technique) {
    case TechniqueType.SUPERSET:
    case TechniqueType.TRISET:
    case TechniqueType.GIANTSET:
      if (subExerciseIndex === 0) {
        return {
          exercise,
          subExerciseIndex: 0,
          isLinkedExercise: false
        };
      } else if (exercise.linkedExercises && exercise.linkedExercises.length >= subExerciseIndex) {
        return {
          exercise: exercise.linkedExercises[subExerciseIndex - 1],
          subExerciseIndex,
          isLinkedExercise: true
        };
      }
      break;
  }

  return {
    exercise,
    subExerciseIndex: 0,
    isLinkedExercise: false
  };
}

export function getTotalSubExercises(exercise: Exercise): number {
  const technique = exercise.techniqueType || TechniqueType.STANDARD;

  switch (technique) {
    case TechniqueType.SUPERSET:
    case TechniqueType.TRISET:
    case TechniqueType.GIANTSET:
      return 1 + (exercise.linkedExercises?.length || 0);
    default:
      return 1;
  }
}

export function shouldRestAfterSubExercise(
  exercise: Exercise,
  currentSubExerciseIndex: number
): boolean {
  const totalSubExercises = getTotalSubExercises(exercise);
  return currentSubExerciseIndex >= totalSubExercises - 1;
}

export function getRestTimeForTechnique(
  exercise: Exercise,
  currentSetIndex: number,
  currentSubExerciseIndex: number,
  currentDropIndex: number,
  currentMiniSetIndex: number
): number {
  const technique = exercise.techniqueType || TechniqueType.STANDARD;

  switch (technique) {
    case TechniqueType.SUPERSET:
    case TechniqueType.TRISET:
    case TechniqueType.GIANTSET:
      if (shouldRestAfterSubExercise(exercise, currentSubExerciseIndex)) {
        return exercise.restTime;
      }
      return 0;

    case TechniqueType.DROPSET:
      const drops = exercise.techniqueParams?.drops || 3;
      if (currentDropIndex < drops - 1) {
        return 10;
      }
      return exercise.restTime;

    case TechniqueType.RESTPAUSE:
      const pauseDuration = exercise.techniqueParams?.pauseDuration || 15;
      const miniSets = exercise.techniqueParams?.miniSets || 3;
      if (currentMiniSetIndex < miniSets - 1) {
        return pauseDuration;
      }
      return exercise.restTime;

    case TechniqueType.CIRCUIT:
      return exercise.techniqueParams?.restDuration || 20;

    case TechniqueType.TABATA:
      return 10;

    default:
      return exercise.restTime;
  }
}

export function getTechniqueInfoText(
  exercise: Exercise,
  currentSetIndex: number,
  currentSubExerciseIndex: number,
  currentDropIndex: number,
  currentMiniSetIndex: number
): string | undefined {
  const technique = exercise.techniqueType || TechniqueType.STANDARD;

  switch (technique) {
    case TechniqueType.SUPERSET:
    case TechniqueType.TRISET:
    case TechniqueType.GIANTSET:
      const totalSubEx = getTotalSubExercises(exercise);
      if (currentSubExerciseIndex < totalSubEx - 1) {
        return `Enchaînez avec l'exercice suivant sans repos`;
      }
      return undefined;

    case TechniqueType.DROPSET:
      const drops = exercise.techniqueParams?.drops || 3;
      if (currentDropIndex < drops - 1) {
        return `Drop ${currentDropIndex + 1}/${drops - 1} - Réduisez le poids et continuez`;
      }
      return undefined;

    case TechniqueType.RESTPAUSE:
      const miniSets = exercise.techniqueParams?.miniSets || 3;
      if (currentMiniSetIndex < miniSets - 1) {
        return `Mini-set ${currentMiniSetIndex + 1}/${miniSets}`;
      }
      return undefined;

    default:
      return undefined;
  }
}
