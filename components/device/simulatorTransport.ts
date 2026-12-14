/**
 * Boîtier virtuel pour tester l'application à la main, sans matériel.
 *
 * Il se comporte exactement comme le vrai boîtier : il envoie des mesures BRUTES d'accéléromètre
 * (100 par seconde, par paquets de 10, encodées puis décodées comme en Bluetooth). Ces mesures sont
 * générées à partir de mouvements réalistes (répétitions, demi-reps, rebond, gestes parasites,
 * bruit du capteur) et passent par le même algorithme de détection que le vrai boîtier.
 * Les données produites sont marquées « simulateur » partout dans l'application.
 */
import { ControlOpcode, DeviceState, decodeAccelPacket, encodeAccelPacket, ACCEL_SAMPLES_PER_PACKET } from './protocol';
import { generateSignal, type RepSpec, type SegmentSpec } from './rawSignal';
import type { AccelSample } from './repDetector';
import type {
  Availability,
  ConnectedDevice,
  DeviceTransport,
  DiscoveredDevice,
  SetConfig,
  TransportCallbacks,
} from './types';

export type SimulatedRepKind = 'good' | 'slow' | 'partial' | 'bounce';

/** Séries types pour tester l'analyse du boîtier et la réaction du coach. */
export type SimScenario = 'easy' | 'grinding' | 'partial' | 'too_heavy';

export const SIM_SCENARIOS: { id: SimScenario; label: string; hint: string }[] = [
  { id: 'easy', label: 'Série facile', hint: 'vitesse rapide et stable' },
  { id: 'grinding', label: 'Fin de série qui ralentit', hint: 'les 3 dernières reps décrochent' },
  { id: 'partial', label: 'Demi-répétitions', hint: 'amplitude incomplète en fin de série' },
  { id: 'too_heavy', label: 'Charge trop lourde', hint: 'arrêt avant l\'objectif' },
];

export const SIMULATED_DEVICE: DiscoveredDevice = {
  id: 'simulator',
  name: 'MyRep Simulateur',
  rssi: -55,
};

/** Amplitude simulée d'une rep complète (m). */
const FULL_ROM = 0.45;
const PERIOD_MS = 10;

export class SimulatorTransport implements DeviceTransport {
  readonly kind = 'simulator' as const;
  private callbacks: TransportCallbacks | null = null;
  private set: SetConfig | null = null;
  private battery = 92;
  /** Horloge du boîtier virtuel (ms) et file des mesures à envoyer. */
  private clockMs = 0;
  private queue: AccelSample[] = [];
  private sequence = 0;
  private streamTimer: ReturnType<typeof setTimeout> | null = null;
  private seed = 1;
  private repsSent = 0;
  /** Dernière commande reçue — affichée dans l'écran de test. */
  lastCommand: ControlOpcode | null = null;

  async availability(): Promise<Availability> {
    return { available: true };
  }

  async requestPermissions() {
    return true;
  }

  async scan(onDevice: (device: DiscoveredDevice) => void, timeoutMs: number) {
    await new Promise((r) => setTimeout(r, Math.min(800, timeoutMs)));
    onDevice(SIMULATED_DEVICE);
  }

  stopScan() {}

  async connect(_deviceId: string, callbacks: TransportCallbacks): Promise<ConnectedDevice> {
    await new Promise((r) => setTimeout(r, 400));
    this.callbacks = callbacks;
    callbacks.onStatus({ version: 2, batteryPercent: this.battery, state: DeviceState.Idle });
    return { ...SIMULATED_DEVICE, transport: 'simulator', firmwareRevision: 'sim-2.0.0', batteryPercent: this.battery };
  }

  async disconnect() {
    this.stopAuto();
    this.callbacks = null;
    this.set = null;
  }

  async startSet(config: SetConfig) {
    this.lastCommand = ControlOpcode.StartSet;
    this.stopAuto();
    this.set = config;
    this.repsSent = 0;
    this.callbacks?.onStatus({ version: 2, batteryPercent: this.battery, state: DeviceState.SetActive });
  }

  async endSet() {
    this.lastCommand = ControlOpcode.EndSet;
    this.stopAuto();
    this.set = null;
    this.battery = Math.max(5, this.battery - 1);
    this.callbacks?.onStatus({ version: 2, batteryPercent: this.battery, state: DeviceState.Idle });
  }

  async calibrate() {
    this.lastCommand = ControlOpcode.Calibrate;
  }

  async identify() {
    this.lastCommand = ControlOpcode.Identify;
  }

  get isSetActive() {
    return this.set !== null;
  }

  get isAutoRunning() {
    return this.streamTimer !== null;
  }

  // ---------------------------------------------------------------------------
  // Mouvements simulés
  // ---------------------------------------------------------------------------

  /** Vitesse moyenne de montée d'une rep fraîche à cette charge (m/s). */
  private baseVelocity() {
    const load = this.set?.loadKg ?? 0;
    return load > 0 ? Math.max(0.35, 0.9 - load / 250) : 0.85;
  }

  private repSpec(velocity: number, extra: Partial<RepSpec> = {}): RepSpec {
    const amplitudeM = extra.amplitudeM ?? FULL_ROM;
    return { kind: 'rep', amplitudeM, eccentricS: 1.4, concentricS: amplitudeM / Math.max(0.12, velocity), topPauseS: 0.5, ...extra };
  }

  /** Une répétition (bouton « Rep propre », « Rep lente »…). */
  simulateRep(kind: SimulatedRepKind = 'good') {
    if (!this.set) return;
    const fatigue = 1 - 0.04 * this.repsSent;
    const v = this.baseVelocity() * fatigue;
    const spec =
      kind === 'slow' ? this.repSpec(v * 0.6)
      : kind === 'partial' ? this.repSpec(v, { amplitudeM: FULL_ROM * 0.5 })
      : kind === 'bounce' ? this.repSpec(v, { bounce: true })
      : this.repSpec(v);
    this.play([spec]);
  }

  /** Joue une série type complète, en temps réel, pour tester l'analyse et le coach. */
  runScenario(scenario: SimScenario) {
    if (!this.set) return;
    const target = this.set.targetReps > 0 ? this.set.targetReps : 8;
    const base = this.baseVelocity();
    const reps: SegmentSpec[] = [];
    const count = scenario === 'too_heavy' ? Math.max(1, target - 3) : target;
    for (let i = 0; i < count; i++) {
      const fromEnd = count - 1 - i;
      if (scenario === 'easy') reps.push(this.repSpec(base * 1.15 * (1 - 0.007 * i)));
      else if (scenario === 'grinding') {
        const f = fromEnd === 0 ? 0.5 : fromEnd === 1 ? 0.6 : fromEnd === 2 ? 0.74 : 1 - 0.02 * i;
        reps.push(this.repSpec(base * f));
      } else if (scenario === 'partial') {
        reps.push(this.repSpec(base * (1 - 0.02 * i), i >= Math.floor(count * 0.5) ? { amplitudeM: FULL_ROM * 0.55 } : {}));
      } else {
        reps.push(this.repSpec(base * 0.8 * (1 - 0.12 * i)));
      }
    }
    // Sortir et reposer la barre : des gestes que l'algorithme doit ignorer.
    this.play([{ kind: 'rerack', durationS: 1.2 }, ...reps, { kind: 'rerack', durationS: 1.2 }]);
  }

  /** Série automatique : reps régulières jusqu'à l'objectif, les deux dernières plus lentes. */
  startAuto() {
    if (!this.set) return;
    const target = this.set.targetReps > 0 ? this.set.targetReps : 10;
    const base = this.baseVelocity();
    this.play(Array.from({ length: target }, (_, i) => this.repSpec(base * (i >= target - 2 ? 0.65 : 1 - 0.03 * i))));
  }

  stopAuto() {
    if (this.streamTimer) clearTimeout(this.streamTimer);
    this.streamTimer = null;
    this.queue = [];
  }

  /** Génère les mesures brutes des mouvements et les ajoute à la file d'envoi. */
  private play(segments: SegmentSpec[]) {
    const needsRest = this.queue.length === 0;
    const { samples } = generateSignal(
      [...(needsRest ? [{ kind: 'rest', durationS: 0.8 } as SegmentSpec] : []), ...segments, { kind: 'rest', durationS: 0.8 }],
      { seed: this.seed++, rateHz: 1000 / PERIOD_MS },
    );
    const offset = this.queue.length ? this.queue[this.queue.length - 1].t + PERIOD_MS : this.clockMs;
    this.queue.push(...samples.map((s) => ({ ...s, t: s.t + offset })));
    this.repsSent += segments.filter((s) => s.kind === 'rep').length;
    if (!this.streamTimer) this.stream();
  }

  /** Envoie la file au rythme réel : un paquet de 10 mesures toutes les 100 ms. */
  private stream() {
    const batch = this.queue.splice(0, ACCEL_SAMPLES_PER_PACKET);
    if (batch.length === 0 || !this.callbacks) {
      this.streamTimer = null;
      return;
    }
    this.clockMs = batch[batch.length - 1].t + PERIOD_MS;
    const packet = encodeAccelPacket({
      sequence: this.sequence++ & 0xffff,
      firstSampleMs: batch[0].t,
      periodMs: PERIOD_MS,
      samples: batch.map((s) => [s.x, s.y, s.z]),
    });
    // Même décodage que pour un paquet reçu en Bluetooth.
    this.callbacks.onAccel(decodeAccelPacket(packet));
    this.streamTimer = setTimeout(() => this.stream(), batch.length * PERIOD_MS);
  }
}
