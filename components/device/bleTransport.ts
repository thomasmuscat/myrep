/**
 * Transport Bluetooth réel (react-native-ble-plx).
 *
 * Le module natif n'existe ni sur le web ni dans Expo Go : il est chargé à la demande et
 * `availability()` explique pourquoi le Bluetooth n'est pas utilisable le cas échéant.
 * Une build de développement est nécessaire : `npx expo run:ios` / `npx expo run:android`
 * (ou `eas build --profile development`).
 */
import { PermissionsAndroid, Platform } from 'react-native';
import {
  UUIDS,
  DEVICE_NAME_PREFIX,
  ControlOpcode,
  base64ToBytes,
  bytesToBase64,
  decodeAccelPacket,
  decodeRepEvent,
  decodeStatus,
  encodeControl,
} from './protocol';
import { LEGACY_UUIDS, LegacyAccelStream } from './legacyStream';
import type {
  Availability,
  ConnectedDevice,
  DeviceTransport,
  DiscoveredDevice,
  SetConfig,
  TransportCallbacks,
} from './types';

type BlePlx = typeof import('react-native-ble-plx');
type BleManager = import('react-native-ble-plx').BleManager;
type BleDevice = import('react-native-ble-plx').Device;
type Subscription = import('react-native-ble-plx').Subscription;

let blePlx: BlePlx | null | undefined;

const loadBlePlx = (): BlePlx | null => {
  if (blePlx !== undefined) return blePlx;
  if (Platform.OS === 'web') {
    blePlx = null;
    return blePlx;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    blePlx = require('react-native-ble-plx') as BlePlx;
  } catch {
    blePlx = null;
  }
  return blePlx;
};

/** Profils d'exercice transmis au boîtier (axe et seuils de détection). */
const exerciseProfile = (name: string): number => {
  const n = name.toLowerCase();
  if (/squat|presse|fente|leg|soulevé|deadlift|hip/.test(n)) return 1; // mouvement vertical lourd
  if (/développé|bench|press|dips|pompe/.test(n)) return 2; // poussée
  if (/tirage|rowing|traction|pull/.test(n)) return 3; // tirage
  if (/curl|extension|élévation|écarté|fly/.test(n)) return 4; // isolation
  return 0; // générique
};

export class BleTransport implements DeviceTransport {
  readonly kind = 'ble' as const;
  private manager: BleManager | null = null;
  private device: BleDevice | null = null;
  private subscriptions: Subscription[] = [];
  /**
   * Boîtier PCB v1.5 (firmware 1.3.x) : pas de service MyRep v2 ni de commandes, seulement un flux
   * de mesures (service 0x1234). L'application compte alors tout elle-même.
   */
  private legacy = false;

  private getManager(): BleManager | null {
    const plx = loadBlePlx();
    if (!plx) return null;
    if (!this.manager) {
      try {
        this.manager = new plx.BleManager();
      } catch {
        // Module JS présent mais binaire natif absent (Expo Go).
        return null;
      }
    }
    return this.manager;
  }

  async availability(): Promise<Availability> {
    if (Platform.OS === 'web') {
      return { available: false, reason: 'Le Bluetooth n\'est pas disponible dans la version web.' };
    }
    const manager = this.getManager();
    if (!manager) {
      return {
        available: false,
        reason: 'Le Bluetooth nécessite une build de développement MyRep (il ne fonctionne pas dans Expo Go).',
      };
    }
    const state = await manager.state();
    if (state === 'PoweredOn') return { available: true };
    if (state === 'Unauthorized') return { available: false, reason: 'Autorisez MyRep à utiliser le Bluetooth dans les réglages.' };
    if (state === 'Unsupported') return { available: false, reason: 'Cet appareil ne prend pas en charge le Bluetooth Low Energy.' };
    return { available: false, reason: 'Activez le Bluetooth de votre téléphone.' };
  }

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true; // iOS : demande système au premier scan
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
    if (apiLevel >= 31) {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      return Object.values(result).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
    }
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  async scan(onDevice: (device: DiscoveredDevice) => void, timeoutMs: number): Promise<void> {
    const manager = this.getManager();
    if (!manager) throw new Error('Bluetooth indisponible');

    const seen = new Set<string>();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        manager.stopDeviceScan();
        resolve();
      }, timeoutMs);

      // Pas de filtre par service : le boîtier PCB v1.5 n'annonce que son nom (« MyRep… »).
      manager.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
        if (error) {
          clearTimeout(timer);
          manager.stopDeviceScan();
          reject(error);
          return;
        }
        if (!device || seen.has(device.id)) return;
        const name = device.localName ?? device.name ?? '';
        const advertisesService = device.serviceUUIDs?.some((u) => u.toLowerCase() === UUIDS.service) ?? false;
        if (!name.startsWith(DEVICE_NAME_PREFIX) && !advertisesService) return;
        seen.add(device.id);
        onDevice({ id: device.id, name: name || 'Boîtier MyRep', rssi: device.rssi ?? null });
      });
    });
  }

  stopScan(): void {
    this.manager?.stopDeviceScan();
  }

  async connect(deviceId: string, callbacks: TransportCallbacks): Promise<ConnectedDevice> {
    const manager = this.getManager();
    if (!manager) throw new Error('Bluetooth indisponible');

    const device = await manager.connectToDevice(deviceId, { timeout: 10_000 });
    await device.discoverAllServicesAndCharacteristics();
    if (Platform.OS === 'android') {
      // 70 octets par paquet de mesures brutes (+ 3 d'en-tête ATT).
      await device.requestMTU(185).catch(() => device);
    }
    this.device = device;

    const readOptional = async (service: string, characteristic: string) => {
      try {
        const c = await device.readCharacteristicForService(service, characteristic);
        return c.value ? base64ToBytes(c.value) : null;
      } catch {
        return null;
      }
    };

    const battery = await readOptional(UUIDS.batteryService, UUIDS.batteryLevel);
    const firmware = await readOptional(UUIDS.deviceInfoService, UUIDS.firmwareRevision);

    const services = await device.services();
    const has = (uuid: string) => services.some((sv) => sv.uuid.toLowerCase() === uuid);
    this.legacy = !has(UUIDS.service) && has(LEGACY_UUIDS.service);
    if (!this.legacy && !has(UUIDS.service)) {
      await device.cancelConnection().catch(() => undefined);
      this.device = null;
      throw new Error("Cet appareil n'est pas un boîtier MyRep (service Bluetooth introuvable).");
    }

    if (this.legacy) {
      const stream = new LegacyAccelStream((packet) => callbacks.onAccel(packet));
      this.subscriptions.push(
        device.monitorCharacteristicForService(LEGACY_UUIDS.service, LEGACY_UUIDS.accel, (error, characteristic) => {
          if (error || !characteristic?.value) return;
          stream.pushNotification(base64ToBytes(characteristic.value), Date.now());
        }),
      );
    } else {
      this.subscriptions.push(
        device.monitorCharacteristicForService(UUIDS.service, UUIDS.repEvent, (error, characteristic) => {
          if (error || !characteristic?.value) return;
          try {
            callbacks.onRep(decodeRepEvent(base64ToBytes(characteristic.value)));
          } catch (e) {
            console.warn('[BLE] paquet RepEvent invalide', e);
          }
        }),
        device.monitorCharacteristicForService(UUIDS.service, UUIDS.rawAccel, (error, characteristic) => {
          if (error || !characteristic?.value) return;
          try {
            callbacks.onAccel(decodeAccelPacket(base64ToBytes(characteristic.value)));
          } catch (e) {
            console.warn('[BLE] paquet de mesures invalide', e);
          }
        }),
        device.monitorCharacteristicForService(UUIDS.service, UUIDS.status, (error, characteristic) => {
          if (error || !characteristic?.value) return;
          callbacks.onStatus(decodeStatus(base64ToBytes(characteristic.value)));
        }),
      );
    }
    this.subscriptions.push(
      device.onDisconnected((error) => {
        this.cleanup();
        callbacks.onDisconnected(error?.message);
      }),
    );

    return {
      id: device.id,
      name: device.localName ?? device.name ?? 'Boîtier MyRep',
      rssi: device.rssi ?? null,
      transport: 'ble',
      batteryPercent: battery?.[0] ?? null,
      firmwareRevision: firmware ? String.fromCharCode(...Array.from(firmware)) : null,
    };
  }

  private cleanup() {
    this.subscriptions.forEach((s) => s.remove());
    this.subscriptions = [];
    this.device = null;
  }

  async disconnect(): Promise<void> {
    const device = this.device;
    this.cleanup();
    if (device) await device.cancelConnection().catch(() => undefined);
  }

  private async write(opcode: ControlOpcode, args: number[] = []) {
    if (!this.device) throw new Error('Aucun boîtier connecté');
    // Boîtier PCB v1.5 : il envoie ses mesures en continu et n'accepte aucune commande.
    if (this.legacy) return;
    await this.device.writeCharacteristicWithResponseForService(
      UUIDS.service,
      UUIDS.control,
      bytesToBase64(encodeControl(opcode, args))
    );
  }

  startSet(config: SetConfig) {
    return this.write(ControlOpcode.StartSet, [exerciseProfile(config.exerciseName), Math.min(255, config.targetReps)]);
  }
  endSet() {
    return this.write(ControlOpcode.EndSet);
  }
  calibrate() {
    return this.write(ControlOpcode.Calibrate);
  }
  identify() {
    return this.write(ControlOpcode.Identify);
  }
}
