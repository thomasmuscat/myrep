import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LegacyAccelStream, parseLegacyAccelText } from '../components/device/legacyStream';
import { RepDetector } from '../components/device/repDetector';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { REP_FLAGS, encodeAccelPacket, type AccelPacket, type RepEvent } from '../components/device/protocol';

const text = (s: string) => Uint8Array.from(Array.from(s, (c) => c.charCodeAt(0)));
const rep = (amplitudeM: number, concentricS: number): SegmentSpec =>
  ({ kind: 'rep', amplitudeM, eccentricS: 1.5, concentricS }) as SegmentSpec;

test('lit les deux formats texte du boîtier PCB v1.5', () => {
  assert.deepEqual(parseLegacyAccelText('X:-30,Y:17,Z:985'), [-30, 17, 985]);
  assert.deepEqual(parseLegacyAccelText('-30;17;85'), [-30, 17, 85]);
  assert.equal(parseLegacyAccelText('Hello'), null);
  assert.equal(parseLegacyAccelText('1;2'), null);
});

test("déduit l'unité de la gravité au repos (milli-g ou centièmes de g)", () => {
  for (const [unit, g] of [['mg', 1000], ['cg', 100]] as const) {
    const packets: AccelPacket[] = [];
    const stream = new LegacyAccelStream((p) => packets.push(p));
    for (let i = 0; i < 40; i++) stream.pushNotification(text(`${-0.03 * g};${0.017 * g};${0.999 * g}`), 1000 + i * 100);
    const samples = packets.flatMap((p) => p.samples);
    const norm = Math.hypot(...samples[samples.length - 1]);
    assert.ok(Math.abs(norm - 1) < 0.01, `${unit} : norme ${norm}`);
    // Ré-échantillonné à 100 Hz : ~10 mesures par mesure reçue.
    assert.ok(samples.length >= 380 && samples.length <= 400, `${unit} : ${samples.length} mesures`);
    assert.ok(packets.every((p) => p.periodMs === 10));
  }
});

test("reconstruit une horloge régulière malgré l'arrivée par paquets du Bluetooth", () => {
  const packets: AccelPacket[] = [];
  const stream = new LegacyAccelStream((p) => packets.push(p));
  // Mesures toutes les 100 ms, livrées par lots toutes les 300 ms.
  for (let i = 0; i < 100; i++) stream.pushNotification(text('0;0;1000'), Math.ceil((i * 100 + 1) / 300) * 300);
  const times = packets.flatMap((p) => p.samples.map((_, k) => p.firstSampleMs + k * p.periodMs));
  for (let k = 1; k < times.length; k++) assert.ok(times[k] > times[k - 1], 'temps strictement croissants');
  assert.ok(Math.abs(stream.samplePeriodMs - 100) < 5, `période estimée ${stream.samplePeriodMs}`);
});

test('transmet tels quels les paquets binaires AccelPacket (firmware amélioré)', () => {
  const packets: AccelPacket[] = [];
  const stream = new LegacyAccelStream((p) => packets.push(p));
  const packet: AccelPacket = { sequence: 7, firstSampleMs: 5000, periodMs: 10, samples: [[0, 0, 1], [0.01, 0, 0.99]] };
  stream.pushNotification(encodeAccelPacket(packet), 1234);
  assert.equal(packets.length, 1);
  assert.equal(packets[0].sequence, 7);
  assert.equal(packets[0].samples.length, 2);
});

/** Série simulée telle que l'envoie le boîtier PCB v1.5 : 10 Hz, 16 mg, ±2 g, en texte. */
function runLegacy(segments: SegmentSpec[], seed: number) {
  const { samples, truth } = generateSignal(segments, { seed });
  const reps: RepEvent[] = [];
  const detector = new RepDetector({ onRep: (e) => reps.push(e) });
  const stream = new LegacyAccelStream((p) =>
    detector.push(p.samples.map(([x, y, z], i) => ({ t: p.firstSampleMs + i * p.periodMs, x, y, z }))),
  );
  for (let i = 0; i + 10 <= samples.length; i += 10) {
    const block = samples.slice(i, i + 10);
    const mg = (['x', 'y', 'z'] as const).map((k) => {
      const g = block.reduce((sum, s) => sum + s[k], 0) / block.length;
      return Math.max(-2048, Math.min(2032, Math.round((g * 1000) / 16) * 16));
    });
    const arrival = Math.ceil((block[9].t + 30) / 45) * 45; // intervalle de connexion Bluetooth
    stream.pushNotification(text(`X:${mg[0]},Y:${mg[1]},Z:${mg[2]}`), arrival);
  }
  detector.flush();
  return { reps, truth };
}

test('boîtier PCB v1.5 (10 Hz) : compte les reps et mesure la vitesse, malgré les parasites', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { reps, truth } = runLegacy([
      { kind: 'rest', durationS: 3 },
      { kind: 'rerack', durationS: 1.5 },
      rep(0.45, 0.6), rep(0.45, 0.7), rep(0.45, 0.8),
      { kind: 'adjust', durationS: 1 },
      rep(0.45, 0.9), rep(0.45, 1.1),
      { kind: 'walk', durationS: 2 },
      rep(0.45, 1.3),
      { kind: 'rerack', durationS: 1.5 },
      { kind: 'rest', durationS: 1 },
    ], seed);
    assert.equal(reps.length, 6, `graine ${seed} : ${reps.length} reps`);
    assert.equal(reps.filter((r) => r.flags & REP_FLAGS.partial).length, 0, `graine ${seed} : fausse demi-rep`);
    reps.forEach((r, i) => {
      const error = Math.abs(r.meanVelocity - truth[i].meanVelocity) / truth[i].meanVelocity;
      assert.ok(error < 0.15, `graine ${seed}, rep ${i + 1} : ${r.meanVelocity} au lieu de ${truth[i].meanVelocity.toFixed(3)}`);
    });
    // La fatigue reste visible malgré la faible fréquence.
    assert.ok(reps[5].meanVelocity < reps[0].meanVelocity * 0.6);
  }
});

test("ne compte pas de rep fantôme pendant l'attente avant la série", () => {
  for (const lead of [2.5, 3, 6]) {
    for (let seed = 1; seed <= 12; seed++) {
      const { samples, truth } = generateSignal(
        [{ kind: 'rest', durationS: lead }, rep(0.45, 0.6), rep(0.45, 0.8), rep(0.45, 1.0), rep(0.45, 1.3)],
        { seed },
      );
      const reps: RepEvent[] = [];
      const detector = new RepDetector({ onRep: (e) => reps.push(e) });
      for (let i = 0; i < samples.length; i += 10) detector.push(samples.slice(i, i + 10));
      detector.flush();
      assert.equal(reps.length, truth.length, `attente ${lead} s, graine ${seed} : ${reps.length} reps`);
    }
  }
});
