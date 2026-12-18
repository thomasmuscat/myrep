/**
 * Étalonnage « N reps connues » : retrouve les reps, règle le comptage, refuse un enregistrement
 * qui ne contient pas les reps annoncées.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrate, combineCalibrations } from '../components/device/calibration';
import { CycleRepDetector } from '../components/device/cycleDetector';
import { finalizeSetEvents } from '../components/device/setAnalysis';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { LegacyAccelStream } from '../components/device/legacyStream';
import type { AccelSample } from '../components/device/repDetector';

const rep = (a: number, c: number, e: number) => ({ kind: 'rep', amplitudeM: a, concentricS: c, eccentricS: e }) as SegmentSpec;

/** Comme le boîtier réel : 10 Hz, texte en mg, 16 mg de résolution. */
function box10(samples: AccelSample[]): AccelSample[] {
  const out: AccelSample[] = [];
  const st = new LegacyAccelStream((p) => p.samples.forEach(([x, y, z], i) => out.push({ t: p.firstSampleMs + i * p.periodMs, x, y, z })));
  for (let i = 0; i + 10 <= samples.length; i += 10) {
    const b = samples.slice(i, i + 10);
    const mg = (['x', 'y', 'z'] as const).map((k) => Math.round(((b.reduce((s, q) => s + q[k], 0) / 10) * 1000) / 16) * 16);
    st.pushNotification(Uint8Array.from(Buffer.from(`X:${mg[0]},Y:${mg[1]},Z:${mg[2]}`)), b[9].t + 40);
  }
  return out;
}
function series(n: number, a: number, c: number, e: number, seed: number) {
  return box10(generateSignal([
    { kind: 'rest', durationS: 2.5 }, { kind: 'rerack', durationS: 1.2 }, { kind: 'rest', durationS: 1 },
    ...Array.from({ length: n }, (_, i) => rep(a * (1 + 0.06 * Math.sin(seed + i)), c, e)),
    { kind: 'rest', durationS: 2 },
  ], { seed, noiseG: 0.015, biasG: 0.03, tiltDeg: 15 }).samples);
}
function count(samples: AccelSample[], result: ReturnType<typeof calibrate>) {
  const reps: unknown[] = [];
  const det = new CycleRepDetector({ tuning: result.tuning, referenceRomM: result.romM, onRep: (e) => reps.push(e) });
  for (let i = 0; i < samples.length; i += 10) det.push(samples.slice(i, i + 10));
  det.flush();
  return finalizeSetEvents(reps as never[]).length;
}

for (const [name, a, c, e] of [['Squat', 0.45, 0.8, 1.4], ['Pompes', 0.28, 0.45, 0.5], ['Élévations', 0.12, 0.6, 0.8]] as const) {
  test(`étalonnage ${name} : 5 reps retrouvées, puis série de 8 bien comptée`, () => {
    for (const seed of [1, 2, 3]) {
      const r = calibrate(series(5, a, c, e, seed), 5, name);
      assert.ok(r.ok, `graine ${seed} : ${r.message}`);
      assert.equal(r.foundReps, 5);
      assert.ok(Math.abs(r.romM! / a - 1) < 0.15, `hauteur ${r.romM} pour ${a}`);
      assert.equal(count(series(8, a, c, e, seed + 10), r), 8, `graine ${seed}`);
    }
  });
}

test('étalonnage refusé si la série ne contient pas les reps annoncées', () => {
  const r = calibrate(series(3, 0.45, 0.8, 1.4, 4), 5, 'Squat');
  assert.equal(r.ok, false);
  assert.match(r.message, /Je ne vois que [34] mouvements? nets?/);
});

test('plusieurs étalonnages se combinent (médiane)', () => {
  const rs = [1, 2, 3].map((s) => calibrate(series(5, 0.45, 0.8, 1.4, s), 5, 'Squat'));
  const c = combineCalibrations(rs)!;
  assert.equal(c.count, 3);
  assert.ok(Math.abs(c.romM / 0.45 - 1) < 0.12, `${c.romM}`);
});
