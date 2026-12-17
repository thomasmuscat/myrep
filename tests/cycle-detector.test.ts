/**
 * Nouvelle méthode de comptage (cycles de mouvement) : polyvalence sur les gabarits et les exercices.
 * Petites et grandes amplitudes, reps lentes ou enchaînées, boîtier qui tourne, boîtier réel à 10 Hz,
 * mise en place (décrocher la barre, marcher) avant la série.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CycleRepDetector } from '../components/device/cycleDetector';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { LegacyAccelStream } from '../components/device/legacyStream';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';
import { finalizeSetEvents } from '../components/device/setAnalysis';
import { LiveMotion } from '../components/device/liveMotion';

const rep = (a: number, c: number, e: number, extra: Partial<SegmentSpec> = {}) =>
  ({ kind: 'rep', amplitudeM: a, eccentricS: e, concentricS: c, ...extra }) as SegmentSpec;
const lead: SegmentSpec[] = [{ kind: 'rest', durationS: 3 }, { kind: 'rerack', durationS: 1.5 }, { kind: 'walk', durationS: 2 }, { kind: 'rest', durationS: 1 }];
const tail: SegmentSpec[] = [{ kind: 'rest', durationS: 1 }, { kind: 'rerack', durationS: 1.5 }, { kind: 'rest', durationS: 1 }];

function signal(segs: SegmentSpec[], seed: number, rotateDeg = 0) {
  const gen = generateSignal(segs, { seed, noiseG: 0.012, biasG: 0.03, tiltDeg: 20 + seed });
  const samples = gen.samples.map((q) => {
    const th = ((rotateDeg * Math.PI) / 180) * Math.sin((2 * Math.PI * q.t) / 2600 + seed);
    const c = Math.cos(th), s = Math.sin(th);
    return { t: q.t, x: q.x, y: c * q.y - s * q.z, z: s * q.y + c * q.z };
  });
  return { samples, truth: gen.truth };
}

/** Rejoue le signal comme le boîtier réel : 10 Hz, texte en mg, 16 mg de résolution. */
function count(segs: SegmentSpec[], seed: number, opts: { box10?: boolean; rotateDeg?: number } = {}) {
  const { samples, truth } = signal(segs, seed, opts.rotateDeg);
  const reps: RepEvent[] = [];
  const det = new CycleRepDetector({ onRep: (e: RepEvent) => reps.push(e) });
  if (!opts.box10) {
    for (let i = 0; i < samples.length; i += 10) det.push(samples.slice(i, i + 10));
  } else {
    const stream = new LegacyAccelStream((p) => det.push(p.samples.map(([x, y, z], i) => ({ t: p.firstSampleMs + i * p.periodMs, x, y, z }))));
    for (let i = 0; i + 10 <= samples.length; i += 10) {
      const b = samples.slice(i, i + 10);
      const mg = (['x', 'y', 'z'] as const).map((k) => Math.round(((b.reduce((s, q) => s + q[k], 0) / 10) * 1000) / 16) * 16);
      stream.pushNotification(Uint8Array.from(Buffer.from(`X:${mg[0]},Y:${mg[1]},Z:${mg[2]}`)), b[9].t + 40);
    }
  }
  det.flush();
  return { reps: finalizeSetEvents(reps), truth };
}

const CASES: Record<string, (s: number) => SegmentSpec[]> = {
  'petite amplitude 25 cm, rapide': (s) => [...lead, ...Array.from({ length: 8 }, (_, i) => rep(0.25 * (1 + 0.06 * Math.sin(s + i)), 0.5 + 0.05 * i, 1.0)), ...tail],
  'grande amplitude 70 cm': (s) => [...lead, ...Array.from({ length: 8 }, (_, i) => rep(0.7 * (1 + 0.05 * Math.sin(s + i)), 0.9 + 0.08 * i, 1.6)), ...tail],
  'reps lentes (2 s)': (s) => [...lead, ...Array.from({ length: 6 }, (_, i) => rep(0.45 * (1 + 0.05 * Math.sin(s + i)), 2 + 0.1 * i, 2.2)), ...tail],
  'enchaîné sans pause': (s) => [...lead, ...Array.from({ length: 10 }, (_, i) => rep(0.4 * (1 + 0.05 * Math.sin(s + i)), 0.6, 0.8, { topPauseS: 0, bottomPauseS: 0 })), ...tail],
};

for (const [name, mk] of Object.entries(CASES)) {
  for (const box10 of [false, true]) {
    test(`comptage ${name}${box10 ? ' (boîtier 10 Hz)' : ''}`, () => {
      for (const seed of [1, 2, 3]) {
        const { reps, truth } = count(mk(seed), seed, { box10 });
        const full = reps.filter((r) => !(r.flags & REP_FLAGS.partial));
        assert.equal(reps.length, truth.length, `graine ${seed} : ${reps.length} reps au lieu de ${truth.length}`);
        assert.equal(full.length, truth.length, `graine ${seed} : ${truth.length - full.length} fausses demi-reps`);
        const errs = reps.map((r, i) => Math.abs(r.meanVelocity / truth[i].meanVelocity - 1));
        assert.ok(Math.max(...errs) < 0.25, `graine ${seed} : vitesse à ${Math.round(Math.max(...errs) * 100)} %`);
      }
    });
  }
}

test('comptage : boîtier qui tourne de 35° (haltère, barre qui roule)', () => {
  for (const seed of [1, 2, 3]) {
    const segs = [...lead, ...Array.from({ length: 8 }, (_, i) => rep(0.4, 0.7 + 0.07 * i, 1.5)), ...tail];
    const { reps, truth } = count(segs, seed, { box10: true, rotateDeg: 35 });
    assert.equal(reps.length, truth.length, `graine ${seed}`);
    assert.equal(reps.filter((r) => r.flags & REP_FLAGS.partial).length, 0, `graine ${seed} : fausses demi-reps`);
  }
});

test('comptage : les vraies demi-reps sont repérées', () => {
  for (const seed of [1, 2, 3]) {
    const segs = [...lead, ...Array.from({ length: 4 }, () => rep(0.45, 0.8, 1.4)), rep(0.22, 0.6, 0.9), rep(0.22, 0.6, 0.9), ...tail];
    const { reps } = count(segs, seed, { box10: true });
    assert.equal(reps.length, 6, `graine ${seed}`);
    const partial = reps.map((r) => !!(r.flags & REP_FLAGS.partial));
    assert.deepEqual(partial, [false, false, false, false, true, true], `graine ${seed}`);
  }
});

test('affichage en direct : pas de dérive quand le boîtier tourne', () => {
  const segs = [{ kind: 'rest', durationS: 2 } as SegmentSpec, ...Array.from({ length: 6 }, () => rep(0.45, 0.8, 1.4, { topPauseS: 0.4 })), { kind: 'rest', durationS: 1 } as SegmentSpec];
  const { samples } = signal(segs, 4, 20);
  const motion = new LiveMotion();
  const deepest: number[] = [];
  let cur = 0;
  for (let i = 0; i < samples.length; i += 10) {
    motion.push(samples.slice(i, i + 10));
    const f = motion.frame(6000, 90, 0.45);
    if (!f) continue;
    for (const d of f.depth) assert.ok(Number.isFinite(d));
    cur = Math.max(cur, f.depthNow);
    // Fin d'une rep : la charge est revenue près du haut.
    if (f.depthNow < 0.2 && cur > 0.4) {
      deepest.push(cur);
      cur = 0;
    }
  }
  // Chaque rep complète doit remplir la jauge (≈ 100 %), sans se tasser ni déborder. La première
  // peut être plus courte : le filtre démarre.
  assert.ok(deepest.length >= 5, `${deepest.length} reps vues`);
  for (const d of deepest.slice(1)) assert.ok(d > 0.75 && d <= 1.25, `profondeur ${deepest.map((x) => x.toFixed(2))}`);
});

test('référence d\'un autre mouvement (pompes après des squats, même nom) : la série est comptée', () => {
  for (const seed of [1, 2, 3]) {
    const segs = [...lead.slice(0, 1), ...Array.from({ length: 10 }, (_, i) => rep(0.28 * (1 + 0.06 * Math.sin(seed + i)), 0.45, 0.5, { topPauseS: 0.1, bottomPauseS: 0 })), ...tail.slice(0, 1)];
    const { samples, truth } = signal(segs, seed);
    const reps: RepEvent[] = [];
    const det = new CycleRepDetector({ referenceRomM: 0.5, onRep: (e: RepEvent) => reps.push(e) });
    for (let i = 0; i < samples.length; i += 10) det.push(samples.slice(i, i + 10));
    det.flush();
    const final = finalizeSetEvents(reps);
    assert.equal(final.length, truth.length, `graine ${seed} : ${final.length} reps`);
    assert.equal(final.filter((r) => r.flags & REP_FLAGS.partial).length, 0, `graine ${seed} : fausses demi-reps`);
  }
});
