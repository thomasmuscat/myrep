/**
 * 1RM estimé : vitesse + reps faites, et proximité de l'échec d'après le ralentissement de la barre.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinedOneRm, describeSet, estimateReserve, repsOneRm } from '../components/strength/oneRm';
import type { WorkoutHistory } from '../components/WorkoutStorage';

// Athlète simulé au développé couché : 1RM réel 100 kg, vitesse d'une rep max 0,17 m/s.
const ONE_RM = 100;
const MVT = 0.17;
const V0 = 1.7;
const velocityAt = (load: number) => V0 - ((V0 - MVT) / ONE_RM) * load;
/** Reps possibles jusqu'à l'échec à une charge donnée (Epley inversé). */
const repsToFailure = (load: number) => Math.round(30 * (ONE_RM / load - 1));
/** Vitesse de chaque rep : la barre ralentit jusqu'à MVT à la dernière rep possible. */
function repVelocities(load: number, reps: number): number[] {
  const max = repsToFailure(load);
  const v1 = velocityAt(load);
  return Array.from({ length: reps }, (_, i) => v1 - ((v1 - MVT) * i) / Math.max(1, max - 1));
}

const now = new Date('2026-12-17T12:00:00Z');
function history(sets: { load: number; reps: number; withSensor: boolean; toFailure?: boolean; daysAgo: number }[]): WorkoutHistory[] {
  return sets.map((s, i) => {
    const date = new Date(now.getTime() - s.daysAgo * 86_400_000).toISOString();
    const velocities = repVelocities(s.load, s.reps);
    const sensor = s.withSensor
      ? {
          source: 'ble',
          reps: s.reps,
          bestVelocity: Math.max(...velocities),
          repVelocities: velocities,
          velocityLossPercent: 0,
          partialReps: 0,
          reserve: estimateReserve(velocities, 'Développé couché'),
        }
      : undefined;
    return {
      id: `h${i}`,
      date,
      exercises: [{ name: 'Développé couché', sets: 1, reps: s.reps, weight: s.load, performed_sets: [{ setNumber: 1, reps: s.reps, weight: s.load, completedAt: date, sensor, ...(s.toFailure ? { toFailure: true } : {}) }] }],
    } as unknown as WorkoutHistory;
  });
}

test('1RM par les reps : 10 reps à l’échec à 75 kg ≈ 100 kg', () => {
  const kg = repsOneRm(75, 10, 0)!;
  assert.ok(Math.abs(kg - ONE_RM) < 3, `${kg}`);
  assert.equal(repsOneRm(75, 8, 2), repsOneRm(75, 10, 0), 'reps faites + reps en réserve = même effort');
  assert.equal(repsOneRm(40, 20, 0), null, 'au-delà de 15 reps : pas fiable');
  assert.equal(repsOneRm(100, 1, 0), 100);
});

test('réserve d’après la vitesse : échec, proche, loin', () => {
  // Série menée jusqu'au bout à 80 kg (≈ 8 reps possibles).
  const full = repVelocities(80, repsToFailure(80));
  assert.equal(estimateReserve(full, 'Développé couché')!.failure, true);
  // Même série arrêtée 3 reps avant.
  const stopped = full.slice(0, full.length - 3);
  const r = estimateReserve(stopped, 'Développé couché')!;
  assert.ok(r.reps !== null && r.reps >= 1 && r.reps <= 4, `${r.reps} reps en réserve`);
  // Barre qui ne ralentit pas : loin de l'échec.
  assert.equal(estimateReserve([0.8, 0.81, 0.79, 0.8], 'Développé couché')!.label, 'Loin de l’échec');
  // Rep ratée : incomplète et beaucoup plus lente.
  const failed = estimateReserve([0.5, 0.45, 0.4, 0.25], 'Développé couché', [false, false, false, true])!;
  assert.equal(failed.failure, true);
});

test('1RM combiné : vitesse et reps se rejoignent sur le vrai max', () => {
  const h = history([
    { load: 60, reps: 8, withSensor: true, daysAgo: 10 },
    { load: 70, reps: 7, withSensor: true, daysAgo: 7 },
    { load: 80, reps: 6, withSensor: true, daysAgo: 3 },
    { load: 85, reps: 5, withSensor: true, daysAgo: 1 },
  ]);
  const c = combinedOneRm(h, 'Développé couché', now)!;
  assert.equal(c.method, 'combiné');
  assert.ok(Math.abs(c.kg - ONE_RM) <= 6, `1RM ${c.kg} kg (vitesse ${c.velocity?.kg}, reps ${c.reps?.kg})`);
});

test('1RM sans boîtier : une série cochée « à l’échec » suffit', () => {
  const c = combinedOneRm(history([{ load: 75, reps: 10, withSensor: false, toFailure: true, daysAgo: 2 }]), 'Développé couché', now)!;
  assert.equal(c.method, 'reps');
  assert.ok(Math.abs(c.kg - ONE_RM) < 4, `${c.kg}`);
  assert.equal(describeSet(c.reps!.best), '10 × 75 kg à l’échec');
});

test('échec coché trop tôt : la vitesse le voit et le dit', () => {
  // Il coche « à l'échec » à 8 reps alors qu'il en avait 12 dans les bras à 70 kg.
  const h = history([
    { load: 60, reps: 6, withSensor: true, daysAgo: 9 },
    { load: 70, reps: 8, withSensor: true, toFailure: true, daysAgo: 6 },
    { load: 80, reps: 5, withSensor: true, daysAgo: 2 },
  ]);
  const c = combinedOneRm(h, 'Développé couché', now)!;
  // La vitesse corrige la série cochée à tort : le 1RM par les reps reste juste.
  assert.ok(Math.abs(c.reps!.kg - ONE_RM) <= 8, `reps ${c.reps?.kg}`);
  assert.match(c.insight ?? '', /il te restait ≈ \d reps/);
});

test('séries arrêtées loin de l’échec sans le cocher : la vitesse annonce de la marge', () => {
  // Deux séries cochées à l'échec mais faites sans boîtier, nettement sous ses capacités,
  // et un profil de vitesse complet.
  const h = history([
    { load: 60, reps: 5, withSensor: true, daysAgo: 12 },
    { load: 70, reps: 4, withSensor: true, daysAgo: 9 },
    { load: 80, reps: 3, withSensor: true, daysAgo: 5 },
    { load: 70, reps: 9, withSensor: false, toFailure: true, daysAgo: 1 },
  ]);
  const c = combinedOneRm(h, 'Développé couché', now)!;
  assert.ok(c.velocity!.kg > c.reps!.kg * 1.05, `vitesse ${c.velocity?.kg} / reps ${c.reps?.kg}`);
});
