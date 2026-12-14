import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandProgram, programProgress, roundLoad, describeProgram, type CoachProgram } from '../components/programPlan';
import type { WorkoutHistory, WorkoutWithExercises } from '../components/WorkoutStorage';

const program: CoachProgram = {
  name: 'Force 4 semaines',
  goal: 'Force',
  description: 'Test',
  weeks: 4,
  sessions: [
    {
      day: 1, name: 'Haut', focus: 'Poussée', estimated_duration_min: 60, warmup: '5 min rameur',
      exercises: [
        { name: 'Développé couché', sets: 4, reps: 5, rep_range: '4-6', weight_kg: 80, rpe: 8, tempo: '3-1-X-0', rest_seconds: 180, notes: 'Omoplates serrées' },
        { name: 'Tractions', sets: 3, reps: 8, rep_range: '8', weight_kg: 0, rpe: 8, tempo: 'n/a', rest_seconds: 120, notes: '' },
      ],
    },
    {
      day: 2, name: 'Bas', focus: '', estimated_duration_min: 55, warmup: '',
      exercises: [{ name: 'Curl haltères', sets: 3, reps: 12, rep_range: '10-12', weight_kg: 8, rpe: 9, tempo: '2-0-1-0', rest_seconds: 60, notes: '' }],
    },
  ],
  progression: [
    { week: 1, focus: 'Prise en main', load_change_percent: 0, sets_change: 0, deload: false },
    { week: 2, focus: '', load_change_percent: 2.5, sets_change: 0, deload: false },
    { week: 3, focus: '', load_change_percent: 5, sets_change: 1, deload: false },
    { week: 4, focus: '', load_change_percent: -10, sets_change: -2, deload: true },
  ],
};

test('roundLoad arrondit à 2,5 kg (1 kg sous 10 kg)', () => {
  assert.equal(roundLoad(82), 82.5);
  assert.equal(roundLoad(8.4), 8);
  assert.equal(roundLoad(0), 0);
  assert.equal(roundLoad(-3), 0);
});

test('expandProgram crée une séance par semaine × jour, dans l\'ordre', () => {
  const sessions = expandProgram(program);
  assert.equal(sessions.length, 8);
  assert.deepEqual(sessions.slice(0, 3).map(s => s.name), ['S1 · Haut', 'S1 · Bas', 'S2 · Haut']);
  assert.deepEqual(sessions.map(s => [s.programWeek, s.programDay]).slice(0, 3), [[1, 1], [1, 2], [2, 1]]);
});

test('expandProgram applique la progression de charge et de séries', () => {
  const sessions = expandProgram(program);
  const bench = (week: number) => sessions.find(s => s.programWeek === week && s.programDay === 1)!.exercises[0];
  assert.equal(bench(1).weight, 80);
  assert.equal(bench(2).weight, 82.5);
  assert.equal(bench(3).weight, 85);
  assert.equal(bench(3).sets, 5);
  assert.equal(bench(4).weight, 72.5);
  assert.equal(bench(4).sets, 2);
  // Poids du corps conservé, tempo nettoyé (X → 1), tempo invalide ignoré
  const week1 = sessions[0].exercises;
  assert.equal(week1[1].weight, 0);
  assert.equal(week1[0].tempo, '3-1-1-0');
  assert.equal(week1[1].tempo, null);
  assert.match(sessions[6].description ?? '', /décharge/);
});

test('un programme d\'une seule séance garde son nom', () => {
  const single = { ...program, weeks: 1, sessions: [program.sessions[0]], progression: [program.progression[0]] };
  const sessions = expandProgram(single);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].name, 'Haut');
});

test('programProgress compte les séances faites et trouve la suivante', () => {
  const workouts = expandProgram(program).map((s, i) => ({
    id: `w${i}`, name: s.name, programId: 'p1', programWeek: s.programWeek, programDay: s.programDay,
  })) as unknown as WorkoutWithExercises[];
  const history = [{ sourceWorkoutId: 'w0' }, { sourceWorkoutId: 'w1' }, { sourceWorkoutId: null }] as WorkoutHistory[];
  const [progress] = programProgress(workouts, history, { p1: 'Force 4 semaines' });
  assert.equal(progress.total, 8);
  assert.equal(progress.done, 2);
  assert.equal(progress.next?.name, 'S2 · Haut');
});

test('describeProgram résume le programme pour le coach', () => {
  const text = describeProgram(program);
  assert.match(text, /Développé couché 4×4-6 80 kg/);
  assert.match(text, /S4 -10% décharge/);
});
