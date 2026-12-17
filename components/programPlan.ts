/**
 * Programmes créés par le coach IA : types et calculs purs (sans accès réseau, testables).
 *
 * Le coach renvoie les séances types d'UNE semaine et un plan de progression semaine
 * par semaine ; on en déduit ici chaque séance concrète (semaine × jour).
 */
import type { NewWorkoutInput, WorkoutHistory, WorkoutWithExercises } from './WorkoutStorage';

export interface ProgramExercise {
  name: string;
  sets: number;
  reps: number;
  rep_range: string;
  weight_kg: number;
  rpe: number;
  tempo: string;
  rest_seconds: number;
  notes: string;
}

export interface ProgramSession {
  day: number;
  name: string;
  focus: string;
  estimated_duration_min: number;
  warmup: string;
  exercises: ProgramExercise[];
}

export interface ProgramWeek {
  week: number;
  focus: string;
  load_change_percent: number;
  sets_change: number;
  deload: boolean;
}

export interface CoachProgram {
  name: string;
  goal: string;
  description: string;
  weeks: number;
  sessions: ProgramSession[];
  progression: ProgramWeek[];
}

/** Arrondi pratique d'une charge : 1 kg sous 10 kg (petits haltères), sinon 2,5 kg. */
export const roundLoad = (kg: number): number => {
  if (kg <= 0) return 0;
  const step = kg < 10 ? 1 : 2.5;
  return Math.round(kg / step) * step;
};

/** Tempo accepté par l'application (4 chiffres) ; « X » devient 1. */
const cleanTempo = (tempo: string): string | null => {
  const parts = (tempo ?? '').toUpperCase().replace(/X/g, '1').split(/[-:/ ]+/).filter(Boolean);
  return parts.length === 4 && parts.every((p) => /^\d$/.test(p)) ? parts.join('-') : null;
};

/** Nom affiché d'une séance du programme. */
export const sessionTitle = (program: Pick<CoachProgram, 'weeks'>, week: number, session: ProgramSession): string =>
  program.weeks > 1 ? `S${week} · ${session.name}` : session.name;

/** Toutes les séances concrètes du programme, dans l'ordre (semaine 1 jour 1, jour 2…). */
export function expandProgram(program: CoachProgram): (NewWorkoutInput & { programWeek: number; programDay: number })[] {
  const result: (NewWorkoutInput & { programWeek: number; programDay: number })[] = [];
  for (let week = 1; week <= program.weeks; week++) {
    const plan = program.progression.find((p) => p.week === week)
      ?? { week, focus: '', load_change_percent: 0, sets_change: 0, deload: false };
    const factor = 1 + plan.load_change_percent / 100;

    program.sessions.forEach((session, index) => {
      const notes = [plan.deload ? 'Semaine de décharge' : '', plan.focus, session.focus, session.warmup ? `Échauffement : ${session.warmup}` : '']
        .filter(Boolean)
        .join(' · ');
      result.push({
        name: sessionTitle(program, week, session),
        description: notes,
        category: 'programme',
        difficulty: 'intermediate',
        duration: session.estimated_duration_min,
        programWeek: week,
        programDay: index + 1,
        exercises: session.exercises.map((ex) => ({
          name: ex.name,
          sets: Math.max(1, ex.sets + plan.sets_change),
          reps: ex.reps,
          weight: roundLoad(ex.weight_kg * factor),
          restTime: ex.rest_seconds,
          tempo: cleanTempo(ex.tempo),
          notes: [ex.rep_range && ex.rep_range !== String(ex.reps) ? `${ex.rep_range} reps` : '', `RPE ${ex.rpe}`, ex.notes]
            .filter(Boolean)
            .join(' · '),
        })),
      });
    });
  }
  return result;
}

export interface ProgramProgress {
  programId: string;
  name: string;
  total: number;
  done: number;
  /** Prochaine séance à faire, ou null si le programme est terminé. */
  next: WorkoutWithExercises | null;
  /** Toutes les séances, dans l'ordre (semaine, jour), avec leur état. */
  sessions: { workout: WorkoutWithExercises; done: boolean }[];
  /** Nombre de semaines du programme. */
  weeks: number;
}

/** Avancement de chaque programme : une séance est faite si l'historique la référence. */
export function programProgress(
  workouts: WorkoutWithExercises[],
  history: WorkoutHistory[],
  programNames: Record<string, string>
): ProgramProgress[] {
  const doneIds = new Set(history.map((h) => h.sourceWorkoutId).filter(Boolean));
  const byProgram = new Map<string, WorkoutWithExercises[]>();
  for (const w of workouts) {
    if (!w.programId) continue;
    byProgram.set(w.programId, [...(byProgram.get(w.programId) ?? []), w]);
  }
  return Array.from(byProgram.entries()).map(([programId, list]) => {
    const ordered = [...list].sort(
      (a, b) => (a.programWeek ?? 0) - (b.programWeek ?? 0) || (a.programDay ?? 0) - (b.programDay ?? 0)
    );
    return {
      programId,
      name: programNames[programId] ?? 'Programme',
      total: ordered.length,
      done: ordered.filter((w) => doneIds.has(w.id)).length,
      next: ordered.find((w) => !doneIds.has(w.id)) ?? null,
      sessions: ordered.map((w) => ({ workout: w, done: doneIds.has(w.id) })),
      weeks: Math.max(1, ...ordered.map((w) => w.programWeek ?? 1)),
    };
  });
}

/** Résumé compact d'un programme, rappelé au coach pour qu'il puisse l'ajuster. */
export function describeProgram(program: CoachProgram): string {
  const sessions = program.sessions.map(s =>
    `${s.name} : ` + s.exercises.map(e => `${e.name} ${e.sets}×${e.rep_range || e.reps} ${e.weight_kg} kg`).join(', ')
  );
  const weeks = program.progression.map(w => `S${w.week} ${w.load_change_percent}%${w.deload ? ' décharge' : ''}`).join(', ');
  return `« ${program.name} », ${program.weeks} semaine(s). ${sessions.join(' | ')}. Progression : ${weeks}.`;
}
