import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmedReference, referenceFor } from '../components/device/amplitudeReference';
import { LegacyAccelStream } from '../components/device/legacyStream';
import { RepDetector } from '../components/device/repDetector';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';
import { finalizeSetEvents } from '../components/device/setAnalysis';

const text = (s: string) => Uint8Array.from(Array.from(s, (c) => c.charCodeAt(0)));
const rep = (amplitudeM: number, concentricS = 0.8, eccentricS = 1.5): SegmentSpec =>
  ({ kind: 'rep', amplitudeM, eccentricS, concentricS }) as SegmentSpec;

test('référence : la plus grande amplitude répétée, pas un mouvement isolé', () => {
  // Sortie de barre (0,70 m) isolée puis squats réguliers autour de 0,45 m.
  assert.ok(Math.abs((confirmedReference([0.7, 0.44, 0.47, 0.45, 0.43]) ?? 0) - 0.45) < 0.011);
  // Une seule rep : pas encore confirmé.
  assert.equal(confirmedReference([0.45]), null);
  // Les demi-reps en fin de série n'abaissent pas la référence.
  assert.ok(Math.abs((confirmedReference([0.45, 0.46, 0.44, 0.45, 0.22, 0.2]) ?? 0) - 0.45) < 0.011);
  // Avant confirmation : on part de la mémoire, sinon du plus grand mouvement.
  assert.equal(referenceFor([0.3], 0.32), 0.32);
  assert.equal(referenceFor([0.3], null), 0.3);
  // Deux reps deux fois plus courtes que d'habitude : ce sont des demi-reps.
  assert.equal(referenceFor([0.22, 0.21], 0.45), 0.45);
  // Trois ou plus, à la même hauteur : c'est un autre mouvement (pompes après des squats…).
  assert.equal(referenceFor([0.22, 0.21, 0.23], 0.45), 0.22);
  // Ancienne référence un peu différente : la série actuelle l'emporte (elle peut descendre).
  assert.ok(Math.abs((referenceFor([0.38, 0.37, 0.39], 0.45) ?? 0) - 0.38) < 0.011);
});

/** Série vue par le boîtier PCB v1.5 (10 Hz, 16 mg, texte), puis classement de fin de série. */
function runSet(segments: SegmentSpec[], seed: number, prior: number | null = null) {
  const { samples } = generateSignal(segments, { seed });
  const live: RepEvent[] = [];
  let stored: number | null = null;
  const detector = new RepDetector({
    referenceRomM: prior,
    onRep: (e) => live.push(e),
    onReference: (r) => (stored = r),
  });
  const stream = new LegacyAccelStream((p) =>
    detector.push(p.samples.map(([x, y, z], i) => ({ t: p.firstSampleMs + i * p.periodMs, x, y, z }))),
  );
  for (let i = 0; i + 10 <= samples.length; i += 10) {
    const block = samples.slice(i, i + 10);
    const mg = (['x', 'y', 'z'] as const).map((k) =>
      Math.round((block.reduce((sum, s) => sum + s[k], 0) / block.length) * 1000 / 16) * 16,
    );
    stream.pushNotification(text(`X:${mg[0]},Y:${mg[1]},Z:${mg[2]}`), Math.ceil((block[9].t + 30) / 45) * 45);
  }
  detector.flush();
  const reps = finalizeSetEvents(live);
  return { reps, partials: reps.filter((r) => r.flags & REP_FLAGS.partial).length, stored: stored as number | null };
}

const jitter = (seed: number, i: number) => 1 + 0.08 * Math.sin(seed * 7.3 + i * 2.1); // ± 8 % d'une rep à l'autre

test('squat régulier : aucune fausse demi-rep, même avec une sortie de barre', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const reps = Array.from({ length: 8 }, (_, i) => rep(0.45 * jitter(seed, i), 0.7 + i * 0.06));
    const { reps: out, partials, stored } = runSet(
      [{ kind: 'rest', durationS: 3 }, rep(0.12, 0.6), { kind: 'walk', durationS: 2 }, ...reps, { kind: 'rerack', durationS: 1.5 }],
      seed,
    );
    assert.equal(out.length, 8 + (out.length > 8 ? 1 : 0), `graine ${seed} : ${out.length} mouvements`);
    const counted = out.filter((r) => (r.romM ?? 0) > 0.3);
    assert.equal(counted.length, 8, `graine ${seed} : ${counted.length} squats`);
    assert.equal(counted.filter((r) => r.flags & REP_FLAGS.partial).length, 0, `graine ${seed} : ${partials} demi-reps`);
    assert.ok(stored && stored > 0.38 && stored < 0.52, `graine ${seed} : référence ${stored}`);
  }
});

test('développé couché (amplitude courte, 0,30 m) : toutes les reps comptées et complètes', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const reps = Array.from({ length: 8 }, (_, i) => rep(0.3 * jitter(seed, i), 0.6 + i * 0.08, 1.2));
    const { reps: out, partials } = runSet([{ kind: 'rest', durationS: 3 }, ...reps, { kind: 'rest', durationS: 1 }], seed);
    assert.equal(out.length, 8, `graine ${seed} : ${out.length} reps`);
    assert.equal(partials, 0, `graine ${seed} : ${partials} demi-reps`);
  }
});

test('demi-reps en fin de série : détectées', () => {
  let found = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { reps: out } = runSet(
      [{ kind: 'rest', durationS: 3 }, rep(0.45, 0.7), rep(0.45, 0.8), rep(0.45, 0.9), rep(0.45, 1.0), rep(0.24, 0.8), rep(0.22, 0.8), { kind: 'rest', durationS: 1 }],
      seed,
    );
    const full = out.filter((r) => !(r.flags & REP_FLAGS.partial));
    assert.equal(full.length, 4, `graine ${seed} : ${full.length} reps complètes`);
    found += out.length - full.length;
  }
  // À 10 Hz, une demi-rep peut être mesurée trop courte et écartée : au moins 3 sur 4 doivent être vues.
  assert.ok(found >= 18, `${found} demi-reps vues sur 24`);
});

test("la référence mémorisée sert à démarrer, mais une nouvelle amplitude l'emporte vite", () => {
  // Mémoire à 0,55 m (autre réglage du banc, autre jour) ; aujourd'hui les reps font 0,40 m.
  for (let seed = 1; seed <= 6; seed++) {
    const reps = Array.from({ length: 6 }, (_, i) => rep(0.4 * jitter(seed, i), 0.8));
    const { partials, stored } = runSet([{ kind: 'rest', durationS: 3 }, ...reps, { kind: 'rest', durationS: 1 }], seed, 0.55);
    assert.equal(partials, 0, `graine ${seed} : ${partials} demi-reps`);
    assert.ok(stored && Math.abs(stored - 0.4) < 0.06, `graine ${seed} : référence ${stored}`);
  }
});
