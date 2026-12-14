import type { AccelPacket, DeviceStatus, RepEvent } from './protocol';

export type TransportKind = 'ble' | 'simulator';

export type ConnectionStatus = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';

export interface DiscoveredDevice {
  id: string;
  name: string;
  rssi: number | null;
}

export interface ConnectedDevice extends DiscoveredDevice {
  transport: TransportKind;
  firmwareRevision: string | null;
  batteryPercent: number | null;
}

export interface SetConfig {
  exerciseName: string;
  /** 0 = répétitions libres. */
  targetReps: number;
  loadKg: number;
  tempo?: string | null;
}

export interface TransportCallbacks {
  /** Répétition comptée par le boîtier lui-même (protocole v1). */
  onRep: (event: RepEvent) => void;
  /** Mesures brutes de l'accéléromètre (protocole v2) : l'application compte elle-même. */
  onAccel: (packet: AccelPacket) => void;
  onStatus: (status: DeviceStatus) => void;
  onDisconnected: (reason?: string) => void;
}

export interface Availability {
  available: boolean;
  /** Message à afficher à l'utilisateur quand le transport est indisponible. */
  reason?: string;
}

/**
 * Un moyen de parler au boîtier. Deux implémentations :
 * - BleTransport : le vrai boîtier, via react-native-ble-plx ;
 * - SimulatorTransport : un boîtier virtuel piloté à la main, pour tester sans matériel.
 * L'écran de séance ne sait pas lequel est utilisé.
 */
export interface DeviceTransport {
  readonly kind: TransportKind;
  availability(): Promise<Availability>;
  requestPermissions(): Promise<boolean>;
  scan(onDevice: (device: DiscoveredDevice) => void, timeoutMs: number): Promise<void>;
  stopScan(): void;
  connect(deviceId: string, callbacks: TransportCallbacks): Promise<ConnectedDevice>;
  disconnect(): Promise<void>;
  startSet(config: SetConfig): Promise<void>;
  endSet(): Promise<void>;
  calibrate(): Promise<void>;
  identify(): Promise<void>;
}
