import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideNextSet } from '../components/device/setDecision';
import { analyzeSet } from '../components/device/setAnalysis';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';

/** Série simulée : une vitesse par rep (m/s), éventuellement des demi-reps. */
const set = (velocities: number[], opts: { partial?: number[]; load?: number } = {}) => {
  const events: RepEvent[] = velocities.map((v, i) => ({
    index: i + 1,
    deviceTimeMs: i * 3000,
    concentricMs: 600,
    eccentricMs: 2000,
    pauseMs: 0,
    meanVelocity: v,
    peakVelocity: v * 1.4,
    romPercent: opts.partial?.includes(i) ? 65 : 99,
    flags: opts.partial?.includes(i) ? REP_FLAGS.partial : 0,
  }));
  return analyzeSet(events, { loadKg: opts.load ?? 80, source: 'simulator' })!;
};

const easy = () => set([0.72, 0.71, 0.70, 0.70, 0.69, 0.69, 0.68, 0.68]);

test('fin de série qui ralentit fortement → charge trop lourde, on baisse', () => {
  const d = decideNextSet({ reps: 8, targetReps: 8, loadKg: 80, sensor: set([0.70, 0.68, 0.65, 0.60, 0.55, 0.48, 0.40, 0.36]), previous: [] });
  assert.equal(d.verdict, 'decrease');
  assert.equal(d.nextWeightKg, 75);
  assert.ok(d.extraRestSeconds > 0);
  assert.ok(d.signals.some((s) => s.includes('ralenti')));
});

test('objectif manqué → on baisse (−5 % puis −10 %)', () => {
  const small = decideNextSet({ reps: 7, targetReps: 8, loadKg: 80, sensor: easy(), previous: [] });
  assert.equal(small.verdict, 'decrease');
  assert.equal(small.nextWeightKg, 75);
  const big = decideNextSet({ reps: 4, targetReps: 8, loadKg: 100, sensor: null, previous: [] });
  assert.equal(big.verdict, 'decrease');
  assert.equal(big.nextWeightKg, 90);
  assert.equal(big.basis, 'reps');
});

test('demi-répétitions → correction technique avant tout', () => {
  const d = decideNextSet({ reps: 8, targetReps: 8, loadKg: 80, sensor: set([0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7], { partial: [4, 5, 6] }), previous: [] });
  assert.equal(d.verdict, 'technique');
  assert.equal(d.nextWeightKg, 75);
  assert.ok(d.signals.some((s) => s.includes('demi-répétition')));
});

test('rapide et stable sur toutes les séries → on monte', () => {
  const d = decideNextSet({
    reps: 8, targetReps: 8, loadKg: 80, sensor: easy(),
    previous: [{ reps: 8, weight: 80, sensor: easy() }, { reps: 8, weight: 80, sensor: easy() }],
  });
  assert.equal(d.verdict, 'increase');
  assert.equal(d.nextWeightKg, 85);
  assert.ok(d.signals.some((s) => s.includes('maintenue')));
});

test('première série facile mais pas très facile → on confirme avant de monter', () => {
  const d = decideNextSet({ reps: 8, targetReps: 8, loadKg: 80, sensor: set([0.72, 0.70, 0.68, 0.66, 0.64, 0.63, 0.62, 0.61]), previous: [] });
  assert.equal(d.verdict, 'keep');
  assert.equal(d.nextWeightKg, null);
});

test('vitesse qui baisse d\'une série à l\'autre → garder la charge, plus de repos', () => {
  const d = decideNextSet({
    reps: 8, targetReps: 8, loadKg: 80, sensor: set([0.58, 0.57, 0.57, 0.56, 0.56, 0.55, 0.55, 0.55]),
    previous: [{ reps: 8, weight: 80, sensor: easy() }],
  });
  assert.equal(d.verdict, 'keep');
  assert.equal(d.extraRestSeconds, 30);
});

test('sans boîtier : objectif dépassé → on monte ; atteint → on garde', () => {
  assert.equal(decideNextSet({ reps: 11, targetReps: 8, loadKg: 60, previous: [] }).verdict, 'increase');
  assert.equal(decideNextSet({ reps: 8, targetReps: 8, loadKg: 60, previous: [] }).verdict, 'keep');
});

test('au poids du corps : on ajuste les répétitions, pas la charge', () => {
  const d = decideNextSet({ reps: 5, targetReps: 10, loadKg: 0, previous: [] });
  assert.equal(d.nextWeightKg, null);
  assert.equal(d.nextReps, 8);
});

test('petits haltères : cran de 1 kg', () => {
  const d = decideNextSet({ reps: 6, targetReps: 12, loadKg: 8, previous: [] });
  assert.equal(d.nextWeightKg, 7);
});

// --- Scénarios du simulateur → décision attendue ---------------------------------
import { mock } from 'node:test';
import { SimulatorTransport, type SimScenario } from '../components/device/simulatorTransport';
import { RawRepSource, memoryReferenceStore } from '../components/device/rawRepSource';

async function playScenario(scenario: SimScenario, target = 8, load = 80) {
  // Chaîne complète : simulateur → paquets bruts → algorithme de détection → analyse.
  const sim = new SimulatorTransport();
  const events: RepEvent[] = [];
  const source = new RawRepSource({ store: memoryReferenceStore(), onRep: (e) => events.push(e) });
  await sim.connect('simulator', { onRep: () => {}, onAccel: (p) => source.push(p), onStatus: () => {}, onDisconnected: () => {} });
  const config = { exerciseName: 'Squat', targetReps: target, loadKg: load, tempo: null };
  await sim.startSet(config);
  source.startSet(config);
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    sim.runScenario(scenario);
    for (let i = 0; i < 500; i++) mock.timers.tick(100);
  } finally {
    mock.timers.reset();
  }
  source.endSet();
  return analyzeSet(events, { loadKg: load, source: 'simulator' })!;
}

test('scénario « fin de série qui ralentit » → baisser la charge', async () => {
  const s = await playScenario('grinding');
  assert.equal(decideNextSet({ reps: s.reps, targetReps: 8, loadKg: 80, sensor: s, previous: [] }).verdict, 'decrease');
});

test('scénario « demi-répétitions » → technique', async () => {
  const s = await playScenario('partial');
  assert.equal(decideNextSet({ reps: s.reps, targetReps: 8, loadKg: 80, sensor: s, previous: [] }).verdict, 'technique');
});

test('scénario « charge trop lourde » → objectif manqué, baisser', async () => {
  const s = await playScenario('too_heavy');
  assert.equal(s.reps, 5);
  const d = decideNextSet({ reps: s.reps, targetReps: 8, loadKg: 80, sensor: s, previous: [] });
  assert.equal(d.verdict, 'decrease');
  assert.equal(d.nextWeightKg, 72.5);
});

test('scénario « série facile » répété → monter la charge', async () => {
  const first = await playScenario('easy');
  const second = await playScenario('easy');
  const d = decideNextSet({ reps: 8, targetReps: 8, loadKg: 80, sensor: second, previous: [{ reps: 8, weight: 80, sensor: first }] });
  assert.equal(d.verdict, 'increase');
});
