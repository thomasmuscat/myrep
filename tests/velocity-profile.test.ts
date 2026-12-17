import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateOneRm,
  lastSessionReadiness,
  loadVelocityProfile,
  measuredExercises,
  minimalVelocity,
  strengthTrend,
  velocityPoints,
} from '../components/velocityProfile';
import { barPath } from '../components/navigation/MyRepTabBar.shape';
import { badgesFor } from '../components/navigation/badges';
import type { WorkoutHistory } from '../components/WorkoutStorage';

const NOW = new Date('2026-12-16T18:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

/** Séance d'historique avec des séries mesurées : [charge, vitesse de la meilleure rep]. */
function session(id: string, ago: number, exercise: string, sets: [number, number][], source = 'ble'): WorkoutHistory {
  return {
    id, sourceWorkoutId: null, aiRecap: null, workoutId: id, workoutName: 'Séance', date: daysAgo(ago), duration: 50,
    totalVolume: null, category: 'general',
    exercises: [{
      name: exercise, sets: sets.length, reps: 5, weight: Math.max(...sets.map((s) => s[0])),
      performed_sets: sets.map(([weight, v], i) => ({
        setNumber: i + 1, reps: 5, weight, completedAt: daysAgo(ago),
        sensor: { source, bestVelocity: v, partialReps: 0, velocityLossPercent: 12 } as never,
      })),
    }],
  };
}

// Squat : v = 1.4 − 0.01 × charge (profil réaliste), le sportif progresse de ~1 %/semaine.
const squatAt = (load: number, weeksAgo: number) => +(1.4 - 0.01 * load + 0.006 * (8 - weeksAgo)).toFixed(3);
const history: WorkoutHistory[] = [];
for (let w = 7; w >= 0; w--) history.push(session('s' + w, w * 7 + 1, 'Squat', [[60, squatAt(60, w)], [80, squatAt(80, w)], [100, squatAt(100, w)]]));
history.push(session('sim', 0, 'Squat', [[200, 2]], 'simulator'));

test('ignore le simulateur et les séries sans mesure', () => {
  const points = velocityPoints(history);
  assert.equal(points.length, 24);
  assert.ok(points.every((p) => p.loadKg <= 100));
  assert.deepEqual(measuredExercises(points), ['Squat']);
});

test('profil charge-vitesse : la droite retrouve la pente', () => {
  const profile = loadVelocityProfile(velocityPoints(history), 'squat', NOW);
  assert.ok(profile);
  assert.ok(Math.abs(profile.slope + 0.01) < 0.001, `pente ${profile.slope}`);
  assert.ok(profile.r2 > 0.9);
});

test("1RM estimé : charge où la vitesse atteint celle d'une rep max", () => {
  const est = estimateOneRm(velocityPoints(history), 'Squat', NOW);
  assert.ok(est);
  assert.equal(est.minimalVelocity, minimalVelocity('Squat'));
  // Vitesse récente ≈ 1.43 − 0.01 × charge → 0,30 m/s vers 113 kg.
  assert.ok(est.kg > 105 && est.kg < 120, `1RM ${est.kg}`);
});

test('pas de 1RM avec une seule charge (droite impossible)', () => {
  const flat = [session('a', 2, 'Squat', [[80, 0.6], [80, 0.58], [80, 0.61]])];
  assert.equal(estimateOneRm(velocityPoints(flat), 'Squat', NOW), null);
});

test('force à charge égale : la progression est visible', () => {
  const trend = strengthTrend(velocityPoints(history), 'Squat', NOW);
  assert.ok(trend);
  assert.equal(trend.referenceLoadKg, 80);
  assert.equal(trend.weekly.length, 8);
  assert.ok((trend.gainPercent ?? 0) >= 5, `gain ${trend.gainPercent}`);
});

test('forme du jour : plus rapide que prévu = positif', () => {
  const fresh = [...history.filter((h) => h.id !== 'sim'), session('today', 0, 'Squat', [[80, 0.72], [100, 0.52]])];
  const r = lastSessionReadiness(velocityPoints(fresh), NOW);
  assert.ok(r && r.percent > 5, `forme ${r?.percent}`);
  const tired = [...history.filter((h) => h.id !== 'sim'), session('today', 0, 'Squat', [[80, 0.55], [100, 0.38]])];
  const t = lastSessionReadiness(velocityPoints(tired), NOW);
  assert.ok(t && t.percent < -5, `forme ${t?.percent}`);
});

test("barre de navigation : l'encoche est centrée", () => {
  const d = barPath(350);
  assert.ok(d.includes('H129') && d.includes('A33,33 0 0 0 207,10'), d);
});

test('pastilles : séance du jour et nouveau trophée', () => {
  const h = [{ date: daysAgo(1) }];
  assert.equal(badgesFor(h, null, null, NOW).index !== undefined, true);
  assert.equal(badgesFor([{ date: NOW.toISOString() }], null, null, NOW).index, undefined);
  assert.equal(badgesFor([], null, null, NOW).index, undefined);
  assert.ok(badgesFor(h, daysAgo(0.5), daysAgo(2), NOW).profile);
  assert.equal(badgesFor(h, daysAgo(2), daysAgo(0.5), NOW).profile, undefined);
});

test('records récents : nouvelle charge, vitesse à charge égale, série parfaite', async () => {
  const { recentRecords, monthGrid } = await import('../components/progress/records');
  const h = [
    session('a', 10, 'Squat', [[80, 0.6], [90, 0.5], [100, 0.42]]),
    session('b', 3, 'Squat', [[80, 0.66], [90, 0.52], [105, 0.4]]),
  ];
  const rec = recentRecords(h);
  assert.ok(rec.some((r) => r.kind === 'RECORD' && r.detail.startsWith('105 kg')), JSON.stringify(rec));
  assert.ok(rec.some((r) => r.kind === 'VITESSE' && r.detail.startsWith('80 kg')));
  assert.ok(rec.some((r) => r.kind === 'PROPRE'));
  const grid = monthGrid(h, NOW.getFullYear(), NOW.getMonth());
  assert.equal(grid.cells.filter(Boolean).length, new Date(NOW.getFullYear(), NOW.getMonth() + 1, 0).getDate());
  assert.equal(grid.sessions, 2);
});

test('série en cours : jours consécutifs jusqu’à aujourd’hui ou hier', async () => {
  const { currentDayStreak } = await import('../components/WorkoutMetrics');
  const day = (d: number) => ({ date: new Date(NOW.getTime() - d * 86_400_000).toISOString(), exercises: [] }) as unknown as WorkoutHistory;
  assert.equal(currentDayStreak([day(0), day(1), day(2), day(4)], NOW), 3);
  assert.equal(currentDayStreak([day(1), day(2)], NOW), 2);
  assert.equal(currentDayStreak([day(3)], NOW), 0);
});
