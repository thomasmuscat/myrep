import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeHistory, maxDayStreak, currentWeekByDay, weeklyAverage } from '../components/WorkoutMetrics';
import type { WorkoutHistory } from '../components/WorkoutStorage';

const entry = (date: string, exercises: WorkoutHistory['exercises'], duration = 30): WorkoutHistory => ({
  id: date, sourceWorkoutId: null, aiRecap: null, workoutId: date, workoutName: 'Test', date, duration, totalVolume: null, exercises, category: 'general',
});

const history = [
  entry('2026-12-07T10:00:00', [{
    name: 'Squat', sets: 3, reps: 5, weight: 100,
    performed_sets: [
      { setNumber: 1, reps: 5, weight: 100, completedAt: '' },
      { setNumber: 2, reps: 5, weight: 105, completedAt: '' },
      { setNumber: 3, reps: 4, weight: 105, completedAt: '' },
    ],
  }], 50),
  // Ancienne entrée, sans détail série par série.
  entry('2026-12-08T10:00:00', [{ name: 'Curl', sets: 3, reps: 10, weight: 12 }], 40),
  entry('2026-12-09T18:00:00', []),
  entry('2026-12-12T18:00:00', []),
];

test('totaux calculés sur les séries réellement effectuées', () => {
  const s = summarizeHistory(history);
  assert.equal(s.reps, 14 + 30);
  assert.equal(s.volumeKg, 500 + 525 + 420 + 360);
  assert.equal(s.sets, 6);
  assert.equal(s.maxWeight, 105);
  assert.equal(s.minutes, 150);
});

test('série de jours consécutifs', () => {
  assert.equal(maxDayStreak(history), 3);
  assert.equal(maxDayStreak([]), 0);
});

test('semaine du lundi au dimanche', () => {
  assert.deepEqual(currentWeekByDay(history, new Date('2026-12-13T20:00:00')), [1, 1, 1, 0, 0, 1, 0]);
});

test('moyenne hebdomadaire', () => {
  assert.equal(weeklyAverage(history, new Date('2026-12-13T20:00:00')), 4);
});
