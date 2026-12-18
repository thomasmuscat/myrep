/**
 * Point d'entrée unique pour le boîtier MyRep (remplace l'ancien BluetoothManager simulé).
 *
 * - Choisit le transport (Bluetooth réel ou simulateur) ;
 * - gère scan, connexion, reconnexion au dernier boîtier, déconnexions ;
 * - diffuse l'état de connexion et les répétitions détectées aux écrans abonnés.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BleTransport } from './bleTransport';
import { SimulatorTransport, SIMULATED_DEVICE } from './simulatorTransport';
import { DeviceState, type RepEvent } from './protocol';
import { RawRepSource, type ReferenceStore } from './rawRepSource';
import { combineCalibrations, type CalibrationResult } from './calibration';
import type {
  Availability,
  ConnectedDevice,
  ConnectionStatus,
  DeviceTransport,
  DiscoveredDevice,
  SetConfig,
  TransportKind,
} from './types';

const STORAGE_KEY = 'myrep.device.v1';
// v2 : les références v1 pouvaient être gonflées (elles ne faisaient que monter) ; on repart à zéro.
const REFERENCE_KEY = 'myrep.rom.v2';

/** Amplitudes de référence apprises, par exercice : en mémoire, sauvegardées sur le téléphone. */
function persistentReferenceStore(): ReferenceStore {
  let values: Record<string, number> = {};
  AsyncStorage.getItem(REFERENCE_KEY)
    .then((raw) => {
      if (raw) values = { ...JSON.parse(raw), ...values };
    })
    .catch(() => undefined);
  const key = (name: string) => name.trim().toLowerCase();
  return {
    get: (name) => (values[key(name)] > 0 ? values[key(name)] : null),
    set: (name, rom) => {
      values = { ...values, [key(name)]: rom };
      AsyncStorage.setItem(REFERENCE_KEY, JSON.stringify(values)).catch(() => undefined);
    },
    all: () => Object.fromEntries(Object.entries(values).filter(([, v]) => v > 0)),
    remove: (name) => {
      const { [key(name)]: _removed, ...rest } = values;
      values = rest;
      AsyncStorage.setItem(REFERENCE_KEY, JSON.stringify(values)).catch(() => undefined);
    },
  };
}
const CALIBRATION_KEY = 'myrep.calibration.v1';

/** Étalonnages par exercice (« 5 reps connues »), sauvegardés sur le téléphone. */
function persistentCalibrationStore() {
  let values: Record<string, CalibrationResult[]> = {};
  AsyncStorage.getItem(CALIBRATION_KEY)
    .then((raw) => {
      if (raw) values = { ...JSON.parse(raw), ...values };
    })
    .catch(() => undefined);
  const key = (name: string) => name.trim().toLowerCase();
  const save = () => AsyncStorage.setItem(CALIBRATION_KEY, JSON.stringify(values)).catch(() => undefined);
  return {
    list: (name: string): CalibrationResult[] => values[key(name)] ?? [],
    add: (result: CalibrationResult) => {
      values = { ...values, [key(result.exercise)]: [...(values[key(result.exercise)] ?? []), result].slice(-5) };
      save();
    },
    remove: (name: string) => {
      const { [key(name)]: _removed, ...rest } = values;
      values = rest;
      save();
    },
    get: (name: string) => combineCalibrations(values[key(name)] ?? []),
  };
}

const SCAN_TIMEOUT_MS = 8000;

export interface DeviceSnapshot {
  mode: TransportKind;
  status: ConnectionStatus;
  device: ConnectedDevice | null;
  discovered: DiscoveredDevice[];
  deviceState: DeviceState;
  error: string | null;
}

type RepListener = (event: RepEvent, source: TransportKind) => void;

class DeviceManagerImpl {
  readonly ble = new BleTransport();
  readonly simulator = new SimulatorTransport();

  private snapshot: DeviceSnapshot = {
    mode: 'ble',
    status: 'disconnected',
    device: null,
    discovered: [],
    deviceState: DeviceState.Idle,
    error: null,
  };
  private listeners = new Set<() => void>();
  private repListeners = new Set<RepListener>();
  private restored = false;
  /** Comptage des répétitions à partir des mesures brutes de l'accéléromètre. */
  private readonly references = persistentReferenceStore();
  private readonly calibrations = persistentCalibrationStore();
  readonly raw = new RawRepSource({
    store: this.references,
    calibrations: this.calibrations,
    onRep: (event) => this.repListeners.forEach((l) => l(event, this.snapshot.mode)),
  });

  // --- état observable -----------------------------------------------------

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<DeviceSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  onRep(listener: RepListener) {
    this.repListeners.add(listener);
    return () => {
      this.repListeners.delete(listener);
    };
  }

  get transport(): DeviceTransport {
    return this.snapshot.mode === 'simulator' ? this.simulator : this.ble;
  }

  get isConnected() {
    return this.snapshot.status === 'connected' && this.snapshot.device !== null;
  }

  // --- persistance -----------------------------------------------------------

  private async persist(lastDeviceId: string | null) {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: this.snapshot.mode, lastDeviceId }));
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }

  /** À appeler au démarrage : restaure le mode et tente de reconnecter le dernier boîtier. */
  async restore() {
    if (this.restored) return;
    this.restored = true;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { mode?: TransportKind; lastDeviceId?: string | null };
      if (saved.mode === 'simulator' || saved.mode === 'ble') this.update({ mode: saved.mode });
      if (saved.lastDeviceId) {
        const availability = await this.transport.availability();
        if (availability.available) await this.connect(saved.lastDeviceId).catch(() => undefined);
      }
    } catch {
      /* rien à restaurer */
    }
  }

  // --- actions ---------------------------------------------------------------

  async setMode(mode: TransportKind) {
    if (mode === this.snapshot.mode) return;
    await this.disconnect();
    this.update({ mode, discovered: [], error: null });
    await this.persist(null);
  }

  availability(): Promise<Availability> {
    return this.transport.availability();
  }

  async scan() {
    const transport = this.transport;
    const availability = await transport.availability();
    if (!availability.available) {
      this.update({ status: 'error', error: availability.reason ?? 'Bluetooth indisponible' });
      return;
    }
    if (!(await transport.requestPermissions())) {
      this.update({ status: 'error', error: 'Autorisation Bluetooth refusée.' });
      return;
    }

    this.update({ status: 'scanning', discovered: [], error: null });
    try {
      await transport.scan((device) => {
        if (this.snapshot.discovered.some((d) => d.id === device.id)) return;
        this.update({ discovered: [...this.snapshot.discovered, device] });
      }, SCAN_TIMEOUT_MS);
      this.update({ status: this.isConnected ? 'connected' : 'disconnected' });
    } catch (error) {
      this.update({ status: 'error', error: error instanceof Error ? error.message : 'Recherche impossible' });
    }
  }

  stopScan() {
    this.transport.stopScan();
    if (this.snapshot.status === 'scanning') this.update({ status: 'disconnected' });
  }

  async connect(deviceId: string) {
    const transport = this.transport;
    const source = transport.kind;
    this.update({ status: 'connecting', error: null });
    try {
      const device = await transport.connect(deviceId, {
        onRep: (event) => this.repListeners.forEach((l) => l(event, source)),
        onAccel: (packet) => this.raw.push(packet),
        onStatus: (status) =>
          this.update({
            deviceState: status.state,
            device: this.snapshot.device ? { ...this.snapshot.device, batteryPercent: status.batteryPercent } : null,
          }),
        onDisconnected: (reason) =>
          this.update({
            status: 'disconnected',
            device: null,
            deviceState: DeviceState.Idle,
            error: reason ? `Boîtier déconnecté : ${reason}` : null,
          }),
      });
      this.update({ status: 'connected', device });
      await this.persist(device.id);
      return device;
    } catch (error) {
      this.update({
        status: 'error',
        device: null,
        error: error instanceof Error ? error.message : 'Connexion impossible',
      });
      throw error;
    }
  }

  /** Raccourci : bascule sur le simulateur et le connecte. */
  async connectSimulator() {
    await this.setMode('simulator');
    return this.connect(SIMULATED_DEVICE.id);
  }

  async disconnect() {
    await this.transport.disconnect().catch(() => undefined);
    this.update({ status: 'disconnected', device: null, deviceState: DeviceState.Idle });
    await this.persist(null);
  }

  async startSet(config: SetConfig) {
    if (!this.isConnected) return;
    this.raw.startSet(config);
    await this.transport.startSet(config).catch((e) => console.warn('[Device] startSet', e));
  }

  async endSet() {
    this.raw.endSet();
    if (!this.isConnected) return;
    await this.transport.endSet().catch((e) => console.warn('[Device] endSet', e));
  }

  /** Amplitudes apprises par exercice (mètres), pour le profil. */
  learnedAmplitudes(): { exercise: string; romM: number }[] {
    return Object.entries(this.references.all?.() ?? {})
      .map(([exercise, romM]) => ({ exercise: exercise.charAt(0).toUpperCase() + exercise.slice(1), romM }))
      .sort((a, b) => a.exercise.localeCompare(b.exercise, 'fr'));
  }

  /** Oublie l'amplitude et l'étalonnage d'un exercice : ils seront réappris. */
  forgetAmplitude(exercise: string) {
    this.references.remove?.(exercise);
    this.calibrations.remove(exercise);
  }

  /** Enregistre un étalonnage réussi : il règle le comptage de cet exercice dès la prochaine série. */
  saveCalibration(result: CalibrationResult) {
    if (!result.ok) return;
    this.calibrations.add(result);
    const combined = this.calibrations.get(result.exercise);
    if (combined) this.references.set(result.exercise, combined.romM);
  }

  /** Étalonnages enregistrés pour un exercice (les 5 derniers). */
  calibrationsFor(exercise: string): CalibrationResult[] {
    return this.calibrations.list(exercise);
  }

  /** Recalibrer = oublier l'amplitude apprise de l'exercice en cours : elle sera réapprise. */
  calibrate() {
    this.raw.resetReference();
    return this.transport.calibrate().catch(() => undefined);
  }

  identify() {
    return this.transport.identify();
  }
}

export const DeviceManager = new DeviceManagerImpl();

/** État du boîtier, réactif. */
export function useDevice(): DeviceSnapshot {
  return useSyncExternalStore(DeviceManager.subscribe, DeviceManager.getSnapshot, DeviceManager.getSnapshot);
}

/** Disponibilité du transport courant (Bluetooth réel ou simulateur). */
export function useDeviceAvailability(mode: TransportKind) {
  const [availability, setAvailability] = useState<Availability | null>(null);
  useEffect(() => {
    let active = true;
    (mode === 'simulator' ? DeviceManager.simulator : DeviceManager.ble)
      .availability()
      .then((a) => active && setAvailability(a))
      .catch(() => active && setAvailability({ available: false, reason: 'Bluetooth indisponible' }));
    return () => {
      active = false;
    };
  }, [mode]);
  return availability;
}
