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

    const tempo = parseTempo(this.set.tempo);
    // Perte de vitesse typique d'une série : ~4 % par rep, plus marquée sur charge lourde.
    const fatigue = 1 - 0.04 * (this.repIndex - 1);
    const noise = () => 1 + (Math.random() - 0.5) * 0.08;
    const baseVelocity = this.set.loadKg > 0 ? Math.max(0.35, 0.9 - this.set.loadKg / 250) : 0.85;

    let meanVelocity = Math.max(0.12, baseVelocity * fatigue * noise());
    let concentricMs = tempo && tempo.concentric > 0.5 ? tempo.concentric * 1000 : 0.45 / meanVelocity * 1000;
    let eccentricMs = (tempo?.eccentric ?? 2) * 1000 * noise();
    let romPercent = 98 + Math.random() * 4;
    let flags = 0;

    if (kind === 'slow') {
      meanVelocity *= 0.6;
      concentricMs *= 1.6;
    } else if (kind === 'partial') {
      romPercent = 62 + Math.random() * 12;
      flags |= REP_FLAGS.partial;
    } else if (kind === 'bounce') {
      eccentricMs *= 0.45;
      flags |= REP_FLAGS.bounce;
    }

    const packet = encodeRepEvent({
      index: this.repIndex,
      deviceTimeMs: Date.now() - this.startedAt,
      concentricMs: concentricMs * (1 / fatigue),
      eccentricMs,
      pauseMs: ((tempo?.bottomPause ?? 0) + (tempo?.topPause ?? 0)) * 1000,
      meanVelocity,
      peakVelocity: meanVelocity * (1.35 + Math.random() * 0.1),
      romPercent,
      flags,
    });

    // Même décodage que pour un paquet reçu en Bluetooth.
    this.callbacks.onRep(decodeRepEvent(packet));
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
