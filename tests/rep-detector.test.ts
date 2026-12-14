import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RepDetector, type MovementVerdict } from '../components/device/repDetector';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';

const rep = (amplitudeM: number, concentricS: number, extra: Partial<SegmentSpec> = {}): SegmentSpec =>
  ({ kind: 'rep', amplitudeM, eccentricS: 1.5, concentricS, ...extra }) as SegmentSpec;

function run(segments: SegmentSpec[], seed: number, opts: { dir?: 1 | -1; reference?: number } = {}) {
  const { samples, truth } = generateSignal(segments, { seed, concentricDirection: opts.dir });
  const reps: RepEvent[] = [];
  const verdicts: MovementVerdict[] = [];
  const detector = new RepDetector({
    concentricDirection: opts.dir,
    referenceRomM: opts.reference ?? null,
    onRep: (e) => reps.push(e),
    onVerdict: (v) => verdicts.push(v),
  });
  // Envoi par paquets de 10 mesures, comme le boîtier.
  for (let i = 0; i < samples.length; i += 10) detector.push(samples.slice(i, i + 10));
  detector.flush();
  return { reps, verdicts, truth, detector };
}

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
const isPartial = (r: RepEvent) => (r.flags & REP_FLAGS.partial) !== 0;
const isBounce = (r: RepEvent) => (r.flags & REP_FLAGS.bounce) !== 0;

test('compte exactement les répétitions d\'une série complète, malgré les mouvements parasites', () => {
  for (const seed of SEEDS) {
    const { reps } = run([
      { kind: 'rest', durationS: 1 },
      { kind: 'rerack', durationS: 1.5 },   // sortir la barre
      rep(0.45, 0.6), rep(0.45, 0.65), rep(0.45, 0.7), rep(0.45, 0.75),
      { kind: 'adjust', durationS: 1 },     // ajuster sa prise
      rep(0.45, 0.8), rep(0.45, 0.9),
      { kind: 'walk', durationS: 2 },       // marcher
      rep(0.45, 1.0), rep(0.45, 1.1),
      { kind: 'rerack', durationS: 1.5 },   // reposer la barre
      { kind: 'rest', durationS: 1 },
    ], seed);
    assert.equal(reps.length, 8, `graine ${seed} : ${reps.length} reps`);
    assert.equal(reps.filter(isPartial).length, 0, `graine ${seed} : fausse demi-rep`);
  }
});

test('mesure la vitesse moyenne de montée à ±12 %', () => {
  for (const seed of SEEDS) {
    const { reps, truth } = run([{ kind: 'rest', durationS: 1 }, rep(0.45, 0.6), rep(0.45, 0.8), rep(0.45, 1.0), rep(0.45, 1.3)], seed);
    assert.equal(reps.length, truth.length);
    reps.forEach((r, i) => {
      const error = Math.abs(r.meanVelocity - truth[i].meanVelocity) / truth[i].meanVelocity;
      assert.ok(error < 0.12, `graine ${seed}, rep ${i + 1} : ${r.meanVelocity} au lieu de ${truth[i].meanVelocity.toFixed(3)}`);
    });
    // La perte de vitesse est bien visible : la dernière rep est nettement plus lente que la première.
    assert.ok(reps[3].meanVelocity < reps[0].meanVelocity * 0.6);
  }
});

test('repère les demi-répétitions', () => {
  for (const seed of SEEDS) {
    const { reps } = run([
      { kind: 'rest', durationS: 1 },
      rep(0.45, 0.7), rep(0.45, 0.7), rep(0.45, 0.75), rep(0.22, 0.5), rep(0.2, 0.5), rep(0.45, 0.8),
    ], seed);
    assert.equal(reps.length, 6, `graine ${seed}`);
    assert.deepEqual(reps.map(isPartial), [false, false, false, true, true, false], `graine ${seed}`);
  }
});

test('ignore un mouvement trop petit (moins de 30 % de l\'amplitude)', () => {
  const { reps, verdicts } = run([{ kind: 'rest', durationS: 1 }, rep(0.45, 0.7), rep(0.45, 0.7), rep(0.1, 0.4), rep(0.45, 0.7)], 3);
  assert.equal(reps.length, 3);
  assert.ok(verdicts.some((v) => v.kind === 'ignored'));
});

test('repère le rebond en bas du mouvement', () => {
  for (const seed of SEEDS) {
    const { reps } = run([
      { kind: 'rest', durationS: 1 },
      rep(0.45, 0.7), rep(0.45, 0.8, { bounce: true } as Partial<SegmentSpec>), rep(0.45, 0.8), rep(0.45, 0.9, { bounce: true } as Partial<SegmentSpec>),
    ], seed);
    assert.deepEqual(reps.map(isBounce), [false, true, false, true], `graine ${seed}`);
  }
});

test('descente lente au tempo (3 s) : toujours une seule rep par mouvement', () => {
  for (const seed of SEEDS) {
    const slow = (c: number) => ({ kind: 'rep', amplitudeM: 0.45, eccentricS: 3, concentricS: c, topPauseS: 0.8 }) as SegmentSpec;
    const { reps } = run([{ kind: 'rest', durationS: 1 }, slow(0.8), slow(0.8), slow(0.9), slow(1)], seed);
    assert.equal(reps.length, 4, `graine ${seed}`);
    reps.forEach((r) => assert.ok(r.eccentricMs > 2000, `graine ${seed} : descente ${r.eccentricMs} ms`));
  }
});

test('le détecteur sait aussi gérer un effort qui fait descendre le boîtier', () => {
  const { reps } = run([{ kind: 'rest', durationS: 1 }, rep(0.5, 0.8), rep(0.5, 0.9), rep(0.5, 1)], 2, { dir: -1 });
  assert.equal(reps.length, 3);
});

test('apprend l\'amplitude de référence et la réutilise', () => {
  const first = run([{ kind: 'rest', durationS: 1 }, rep(0.45, 0.7), rep(0.45, 0.75), rep(0.45, 0.8)], 4);
  const reference = first.detector.referenceRomM!;
  assert.ok(Math.abs(reference - 0.45) / 0.45 < 0.15, `référence ${reference}`);
  // Série suivante : dès la première rep, une demi-rep est reconnue grâce à la référence apprise.
  const next = run([{ kind: 'rest', durationS: 1 }, rep(0.2, 0.5), rep(0.45, 0.7)], 5, { reference });
  assert.deepEqual(next.reps.map(isPartial), [true, false]);
});

test('reste fiable avec un capteur plus bruité et un boîtier très penché', () => {
  for (const seed of SEEDS) {
    const { samples } = generateSignal(
      [{ kind: 'rest', durationS: 1 }, rep(0.4, 0.6), rep(0.4, 0.7), rep(0.4, 0.8), { kind: 'adjust', durationS: 1 }, rep(0.4, 0.9), rep(0.4, 1.0), rep(0.4, 1.2)],
      { seed, noiseG: 0.012, tiltDeg: 30, biasG: 0.03 },
    );
    const reps: RepEvent[] = [];
    const detector = new RepDetector({ onRep: (e) => reps.push(e) });
    for (let i = 0; i < samples.length; i += 10) detector.push(samples.slice(i, i + 10));
    detector.flush();
    assert.equal(reps.length, 6, `graine ${seed}`);
  }
});

test('analyse rapide : moins de 2 ms de calcul par paquet de 10 mesures', () => {
  const { samples } = generateSignal([{ kind: 'rest', durationS: 1 }, ...Array.from({ length: 12 }, () => rep(0.45, 0.8))], { seed: 9 });
  const detector = new RepDetector();
  const t0 = performance.now();
  for (let i = 0; i < samples.length; i += 10) detector.push(samples.slice(i, i + 10));
  const perPacket = (performance.now() - t0) / (samples.length / 10);
  assert.ok(perPacket < 2, `${perPacket.toFixed(2)} ms par paquet`);
});

test('poulies et machines : boîtier sur la pile de poids, l\'effort la fait toujours monter', async () => {
  const { concentricDirectionFor } = await import('../components/device/rawRepSource');
  for (const name of ['Tirage vertical', 'Tirage horizontal poulie basse', 'Extension triceps poulie haute', 'Squat', 'Curl haltères']) {
    assert.equal(concentricDirectionFor(name), 1, name);
  }
});
