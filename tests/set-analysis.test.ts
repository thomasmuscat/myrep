import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSet } from '../components/device/setAnalysis';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';

const rep = (index: number, meanVelocity: number, extra: Partial<RepEvent> = {}): RepEvent => ({
  index,
  deviceTimeMs: index * 3000,
  concentricMs: 1000,
  eccentricMs: 3000,
  pauseMs: 0,
  meanVelocity,
  peakVelocity: meanVelocity * 1.4,
  romPercent: 100,
  flags: 0,
  ...extra,
});

test('série vide : pas d\'analyse', () => {
  assert.equal(analyzeSet([], { loadKg: 60, source: 'ble' }), null);
});

test('perte de vitesse, puissance et Power Index', () => {
  const summary = analyzeSet([rep(1, 0.8), rep(2, 0.7), rep(3, 0.6)], {
    loadKg: 100,
    bodyWeightKg: 80,
    tempo: '3-0-1-0',
    source: 'ble',
  })!;
  assert.equal(summary.reps, 3);
  assert.equal(summary.meanVelocity, 0.7);
  assert.equal(summary.velocityLossPercent, 25); // (0,8 - 0,6) / 0,8
  assert.equal(summary.powerW, Math.round(100 * 9.81 * 0.7));
  assert.equal(summary.tempoScore, 100);
  assert.equal(summary.mpi!.basic, Math.round(((100 * 0.7) / 80) * 1000) / 1000);
});

test('les défauts détectés par le boîtier font baisser la qualité', () => {
  const clean = analyzeSet([rep(1, 0.6), rep(2, 0.6)], { loadKg: 50, source: 'ble' })!;
  const faulty = analyzeSet(
    [rep(1, 0.6, { flags: REP_FLAGS.bounce }), rep(2, 0.6, { romPercent: 60, flags: REP_FLAGS.partial })],
    { loadKg: 50, source: 'ble' }
  )!;
  assert.ok(faulty.quality < clean.quality);
  assert.equal(faulty.bounceReps, 1);
  assert.equal(faulty.partialReps, 1);
});

test('sans poids de corps, pas de Power Index', () => {
  assert.equal(analyzeSet([rep(1, 0.6)], { loadKg: 50, source: 'simulator' })!.mpi, null);
});
