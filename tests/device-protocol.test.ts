import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { RawRepSource, memoryReferenceStore } from '../components/device/rawRepSource';
import {
  REP_FLAGS,
  base64ToBytes,
  bytesToBase64,
  decodeRepEvent,
  encodeControl,
  encodeRepEvent,
  ControlOpcode,
  parseTempo,
  tempoAdherence,
  encodeAccelPacket,
  decodeAccelPacket,
  ACCEL_HEADER_LENGTH,
  REP_PACKET_LENGTH,
} from '../components/device/protocol';
import { SimulatorTransport } from '../components/device/simulatorTransport';

const sample = {
  index: 7,
  deviceTimeMs: 123_456,
  concentricMs: 950,
  eccentricMs: 2_980,
  pauseMs: 1_000,
  meanVelocity: 0.512,
  peakVelocity: 0.734,
  romPercent: 97,
  flags: REP_FLAGS.bounce,
};

test('un RepEvent fait exactement 20 octets (une notification BLE sans négociation de MTU)', () => {
  assert.equal(encodeRepEvent(sample).length, REP_PACKET_LENGTH);
  assert.equal(REP_PACKET_LENGTH, 20);
});

test('encodage puis décodage restituent la répétition', () => {
  assert.deepEqual(decodeRepEvent(encodeRepEvent(sample)), sample);
});

test('le passage par base64 (format de react-native-ble-plx) est sans perte', () => {
  const bytes = encodeRepEvent(sample);
  assert.deepEqual(base64ToBytes(bytesToBase64(bytes)), bytes);
  assert.equal(bytesToBase64(Uint8Array.from([1, 2, 3, 4])), 'AQIDBA==');
});

test('un paquet trop court ou d\'une autre version est refusé', () => {
  assert.throws(() => decodeRepEvent(new Uint8Array(10)));
  const wrongVersion = encodeRepEvent(sample);
  wrongVersion[0] = 99;
  assert.throws(() => decodeRepEvent(wrongVersion));
});

test('commande START_SET', () => {
  assert.deepEqual(Array.from(encodeControl(ControlOpcode.StartSet, [2, 10])), [0x01, 2, 10]);
});

test('lecture du tempo', () => {
  assert.deepEqual(parseTempo('3-1-1-0'), { eccentric: 3, bottomPause: 1, concentric: 1, topPause: 0 });
  assert.deepEqual(parseTempo('31X0'), { eccentric: 3, bottomPause: 1, concentric: 0.5, topPause: 0 });
  assert.equal(parseTempo('vite'), null);
  assert.equal(parseTempo(null), null);
});

test('respect du tempo', () => {
  const target = parseTempo('3-0-1-0')!;
  assert.equal(tempoAdherence({ eccentricMs: 3000, concentricMs: 1000 }, target), 100);
  assert.equal(tempoAdherence({ eccentricMs: 3200, concentricMs: 1050 }, target), 100); // tolérance 10 %
  // Descente 3 fois trop rapide, montée conforme : moyenne des deux phases.
  assert.equal(tempoAdherence({ eccentricMs: 1000, concentricMs: 1000 }, target), 72);
  // Les deux phases très éloignées de la consigne.
  assert.ok(tempoAdherence({ eccentricMs: 600, concentricMs: 3000 }, target) < 30);
});

test('paquet de mesures brutes : encodage puis décodage identiques (au milli-g près)', () => {
  const packet = {
    sequence: 65535,
    firstSampleMs: 123456,
    periodMs: 10,
    samples: [[0.012, -0.98, 0.21], [1.5, -2.25, 0]] as [number, number, number][],
  };
  const bytes = encodeAccelPacket(packet);
  assert.equal(bytes.length, ACCEL_HEADER_LENGTH + 12);
  assert.deepEqual(decodeAccelPacket(bytes), packet);
});

test('simulateur → données brutes → algorithme : les reps sont comptées, et rien hors série', async () => {
  const reps: number[] = [];
  const source = new RawRepSource({ store: memoryReferenceStore(), onRep: (e) => reps.push(e.index) });
  const sim = new SimulatorTransport();
  await sim.connect('simulator', { onRep: () => {}, onAccel: (p) => source.push(p), onStatus: () => {}, onDisconnected: () => {} });

  sim.simulateRep('good');
  assert.equal(sim.isAutoRunning, false, 'aucun mouvement sans START_SET');

  const config = { exerciseName: 'Squat', targetReps: 5, loadKg: 80, tempo: '3-0-1-0' };
  await sim.startSet(config);
  source.startSet(config);
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    sim.simulateRep('good');
    sim.simulateRep('good');
    sim.simulateRep('partial');
    for (let i = 0; i < 200; i++) mock.timers.tick(100);
  } finally {
    mock.timers.reset();
  }
  source.endSet();
  assert.deepEqual(reps, [1, 2, 3]);
});
