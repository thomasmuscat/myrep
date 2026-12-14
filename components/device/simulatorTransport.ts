/**
 * Boîtier virtuel pour tester l'application à la main, sans matériel.
 *
 * Il passe par EXACTEMENT le même chemin que le vrai boîtier : chaque rep simulée est
 * encodée en paquet binaire de 20 octets puis décodée par `decodeRepEvent`, comme si elle
 * arrivait en Bluetooth. Les données produites sont marquées « simulateur » partout dans
 * l'application et ne sont jamais enregistrées dans le Power Index.
 */
import { ControlOpcode, DeviceState, REP_FLAGS, decodeRepEvent, encodeRepEvent, parseTempo } from './protocol';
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

export class SimulatorTransport implements DeviceTransport {
  readonly kind = 'simulator' as const;
  private callbacks: TransportCallbacks | null = null;
  private set: SetConfig | null = null;
  private repIndex = 0;
  private startedAt = Date.now();
  private battery = 92;
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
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
    this.startedAt = Date.now();
    callbacks.onStatus({ version: 1, batteryPercent: this.battery, state: DeviceState.Idle });
    return { ...SIMULATED_DEVICE, transport: 'simulator', firmwareRevision: 'sim-1.0.0', batteryPercent: this.battery };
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
    this.repIndex = 0;
    this.callbacks?.onStatus({ version: 1, batteryPercent: this.battery, state: DeviceState.SetActive });
  }

  async endSet() {
    this.lastCommand = ControlOpcode.EndSet;
    this.stopAuto();
    this.set = null;
    this.battery = Math.max(5, this.battery - 1);
    this.callbacks?.onStatus({ version: 1, batteryPercent: this.battery, state: DeviceState.Idle });
  }

  async calibrate() {
    this.lastCommand = ControlOpcode.Calibrate;
    this.callbacks?.onStatus({ version: 1, batteryPercent: this.battery, state: DeviceState.Calibrating });
    await new Promise((r) => setTimeout(r, 1500));
    this.callbacks?.onStatus({ version: 1, batteryPercent: this.battery, state: DeviceState.Idle });
  }

  async identify() {
    this.lastCommand = ControlOpcode.Identify;
  }

  get isSetActive() {
    return this.set !== null;
  }

  get isAutoRunning() {
    return this.autoTimer !== null;
  }

  /** Simule une répétition. Sans série active (pas de START_SET), rien n'est émis, comme le vrai boîtier. */
  simulateRep(kind: SimulatedRepKind = 'good') {
    if (!this.callbacks || !this.set) return;
    this.repIndex += 1;

    // Perte de vitesse typique d'une série : ~4 % par rep.
    const fatigue = 1 - 0.04 * (this.repIndex - 1);
    const noise = () => 1 + (Math.random() - 0.5) * 0.08;

    let meanVelocity = Math.max(0.12, this.baseVelocity() * fatigue * noise());
    let romPercent = 98 + Math.random() * 4;
    let flags = 0;
    let eccentricFactor = 1;

    if (kind === 'slow') {
      meanVelocity *= 0.6;
    } else if (kind === 'partial') {
      romPercent = 62 + Math.random() * 12;
      flags |= REP_FLAGS.partial;
    } else if (kind === 'bounce') {
      eccentricFactor = 0.45;
      flags |= REP_FLAGS.bounce;
    }
    this.emit(meanVelocity, romPercent, flags, eccentricFactor);
  }

  /** Vitesse de référence d'une rep fraîche à cette charge (m/s). */
  private baseVelocity() {
    const load = this.set?.loadKg ?? 0;
    return load > 0 ? Math.max(0.35, 0.9 - load / 250) : 0.85;
  }

  /** Encode puis décode un paquet, exactement comme un paquet reçu en Bluetooth. */
  private emit(meanVelocity: number, romPercent: number, flags: number, eccentricFactor = 1) {
    if (!this.callbacks || !this.set) return;
    const tempo = parseTempo(this.set.tempo);
    const noise = () => 1 + (Math.random() - 0.5) * 0.08;
    const v = Math.max(0.12, meanVelocity);
    const concentricMs = tempo && tempo.concentric > 0.5 ? tempo.concentric * 1000 : (0.45 / v) * 1000;
    const packet = encodeRepEvent({
      index: this.repIndex,
      deviceTimeMs: Date.now() - this.startedAt,
      concentricMs,
      eccentricMs: (tempo?.eccentric ?? 2) * 1000 * noise() * eccentricFactor,
      pauseMs: ((tempo?.bottomPause ?? 0) + (tempo?.topPause ?? 0)) * 1000,
      meanVelocity: v,
      peakVelocity: v * (1.35 + Math.random() * 0.1),
      romPercent,
      flags,
    });
    this.callbacks.onRep(decodeRepEvent(packet));
  }

  /**
   * Joue une série type complète (une rep toutes les 0,4 s) pour tester l'analyse :
   * facile, fin de série qui ralentit, demi-répétitions, ou charge trop lourde.
   */
  runScenario(scenario: SimScenario) {
    if (!this.set) return;
    this.stopAuto();
    const target = this.set.targetReps > 0 ? this.set.targetReps : 8;
    const base = this.baseVelocity();
    const jitter = () => 1 + (Math.random() - 0.5) * 0.03;

    const reps: { v: number; rom: number; flags: number }[] = [];
    const count = scenario === 'too_heavy' ? Math.max(1, target - 3) : target;
    for (let i = 0; i < count; i++) {
      const fromEnd = count - 1 - i;
      let v = base;
      let rom = 98 + Math.random() * 3;
      let flags = 0;
      if (scenario === 'easy') {
        v = base * 1.15 * (1 - 0.007 * i);
      } else if (scenario === 'grinding') {
        v = fromEnd === 0 ? base * 0.5 : fromEnd === 1 ? base * 0.6 : fromEnd === 2 ? base * 0.74 : base * (1 - 0.02 * i);
      } else if (scenario === 'partial') {
        v = base * (1 - 0.02 * i);
        if (i >= Math.floor(count * 0.5)) {
          rom = 60 + Math.random() * 10;
          flags = REP_FLAGS.partial;
        }
      } else {
        v = base * 0.8 * (1 - 0.12 * i);
      }
      reps.push({ v: v * jitter(), rom, flags });
    }

    let i = 0;
    const tick = () => {
      if (!this.set || i >= reps.length) {
        this.autoTimer = null;
        return;
      }
      const r = reps[i++];
      this.repIndex += 1;
      this.emit(r.v, r.rom, r.flags);
      this.autoTimer = setTimeout(tick, 400);
    };
    this.autoTimer = setTimeout(tick, 300);
  }

  /** Enchaîne automatiquement les reps au rythme du tempo jusqu'à l'objectif. */
  startAuto() {
    if (!this.set || this.autoTimer) return;
    const tempo = parseTempo(this.set.tempo);
    const repDuration = tempo
      ? (tempo.eccentric + tempo.bottomPause + Math.max(0.6, tempo.concentric) + tempo.topPause) * 1000
      : 2500;
    const target = this.set.targetReps > 0 ? this.set.targetReps : 10;

    const tick = () => {
      if (!this.set || this.repIndex >= target) {
        this.autoTimer = null;
        return;
      }
      this.simulateRep(this.repIndex >= target - 2 ? 'slow' : 'good');
      this.autoTimer = setTimeout(tick, repDuration);
    };
    this.autoTimer = setTimeout(tick, 600);
  }

  stopAuto() {
    if (this.autoTimer) clearTimeout(this.autoTimer);
    this.autoTimer = null;
  }
}
