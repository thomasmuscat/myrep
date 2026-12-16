/**
 * Protocole Bluetooth Low Energy du boîtier MyRep — version 1.
 *
 * Source de vérité partagée avec le firmware (firmware/myrep_tracker/myrep_tracker.ino)
 * et décrite dans docs/protocole-ble.md. Toute modification doit être faite aux trois endroits
 * et incrémenter PROTOCOL_VERSION.
 *
 * Version 2 : le boîtier (un simple accéléromètre) envoie ses mesures BRUTES (~100/s, par paquets
 * de 10) sur la caractéristique « rawAccel ». L'application détecte elle-même les répétitions
 * (components/device/repDetector.ts). Le paquet RepEvent de la version 1 reste accepté, pour un
 * futur boîtier qui compterait lui-même.
 * Tous les entiers sont en little-endian.
 */

export const PROTOCOL_VERSION = 2;
/** Versions de paquets acceptées par l'application. */
export const ACCEPTED_VERSIONS = new Set([1, 2]);

/** Préfixe du nom annoncé par le boîtier (ex. « MyRep-3F2A »). */
export const DEVICE_NAME_PREFIX = 'MyRep';

export const UUIDS = {
  /** Service MyRep (personnalisé). */
  service: '6d797265-7000-4000-8000-000000000001',
  /** Notify — un paquet RepEvent par répétition détectée. */
  repEvent: '6d797265-7000-4000-8000-000000000002',
  /** Write — commandes envoyées par l'application. */
  control: '6d797265-7000-4000-8000-000000000003',
  /** Read + notify — état du boîtier. */
  status: '6d797265-7000-4000-8000-000000000004',
  /** Notify — mesures brutes de l'accéléromètre (paquets AccelPacket). */
  rawAccel: '6d797265-7000-4000-8000-000000000005',
  /** Services standards Bluetooth SIG. */
  batteryService: '0000180f-0000-1000-8000-00805f9b34fb',
  batteryLevel: '00002a19-0000-1000-8000-00805f9b34fb',
  deviceInfoService: '0000180a-0000-1000-8000-00805f9b34fb',
  firmwareRevision: '00002a26-0000-1000-8000-00805f9b34fb',
} as const;

export const PACKET_TYPE = { rep: 0x01, accel: 0x02 } as const;

export const REP_FLAGS = {
  /** Rebond détecté en bas du mouvement. */
  bounce: 1 << 0,
  /** Balancement latéral au-delà du seuil. */
  sway: 1 << 1,
  /** Amplitude incomplète par rapport à la calibration. */
  partial: 1 << 2,
} as const;

export enum ControlOpcode {
  /** [0x01, exerciseProfile:u8, targetReps:u8] */
  StartSet = 0x01,
  /** [0x02] */
  EndSet = 0x02,
  /** [0x03] — le boîtier mesure l'amplitude de référence sur les 2 prochaines reps. */
  Calibrate = 0x03,
  /** [0x04] — fait clignoter la LED pour repérer le boîtier. */
  Identify = 0x04,
  /** [0x05] — mise en veille profonde. */
  Sleep = 0x05,
}

export enum DeviceState {
  Idle = 0,
  SetActive = 1,
  Calibrating = 2,
}

/** Une répétition telle que mesurée par le boîtier. */
export interface RepEvent {
  /** Index de la rep dans la série, à partir de 1. */
  index: number;
  /** Horodatage du boîtier (ms depuis le démarrage). */
  deviceTimeMs: number;
  /** Durée de la phase concentrique (montée), ms. */
  concentricMs: number;
  /** Durée de la phase excentrique (descente), ms. */
  eccentricMs: number;
  /** Durée des pauses (bas + haut), ms. */
  pauseMs: number;
  /** Vitesse moyenne concentrique, m/s. */
  meanVelocity: number;
  /** Pic de vitesse concentrique, m/s. */
  peakVelocity: number;
  /** Amplitude en % de la référence calibrée (100 = amplitude complète). */
  romPercent: number;
  flags: number;
  /** Amplitude mesurée en mètres (algorithme de l'app ; absent des paquets du boîtier). */
  romM?: number;
  /** Référence mémorisée pour l'exercice au début de la série, en mètres. */
  priorRomM?: number | null;
}

export interface DeviceStatus {
  version: number;
  batteryPercent: number;
  state: DeviceState;
}

// ---------------------------------------------------------------------------
// Encodage / décodage
// ---------------------------------------------------------------------------

export const REP_PACKET_LENGTH = 20;

/**
 * Paquet RepEvent (20 octets) :
 *  0  u8  version
 *  1  u8  type (0x01)
 *  2  u16 index de rep
 *  4  u32 horodatage boîtier (ms)
 *  8  u16 concentrique (ms)
 * 10  u16 excentrique (ms)
 * 12  u16 vitesse moyenne (mm/s)
 * 14  u16 pic de vitesse (mm/s)
 * 16  u8  amplitude (% de la calibration, 0–255)
 * 17  u8  drapeaux (REP_FLAGS)
 * 18  u16 pauses (ms)
 */
export function decodeRepEvent(bytes: Uint8Array): RepEvent {
  if (bytes.length < REP_PACKET_LENGTH) {
    throw new Error(`Paquet RepEvent trop court (${bytes.length} octets)`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint8(0);
  if (!ACCEPTED_VERSIONS.has(version)) {
    throw new Error(`Version de protocole non prise en charge : ${version}`);
  }
  if (view.getUint8(1) !== PACKET_TYPE.rep) {
    throw new Error('Type de paquet inattendu');
  }
  return {
    index: view.getUint16(2, true),
    deviceTimeMs: view.getUint32(4, true),
    concentricMs: view.getUint16(8, true),
    eccentricMs: view.getUint16(10, true),
    meanVelocity: view.getUint16(12, true) / 1000,
    peakVelocity: view.getUint16(14, true) / 1000,
    romPercent: view.getUint8(16),
    flags: view.getUint8(17),
    pauseMs: view.getUint16(18, true),
  };
}

/** Inverse de decodeRepEvent — utilisé par le simulateur et les tests. */
export function encodeRepEvent(event: RepEvent): Uint8Array {
  const bytes = new Uint8Array(REP_PACKET_LENGTH);
  const view = new DataView(bytes.buffer);
  const u16 = (v: number) => Math.max(0, Math.min(0xffff, Math.round(v)));
  view.setUint8(0, PROTOCOL_VERSION);
  view.setUint8(1, PACKET_TYPE.rep);
  view.setUint16(2, u16(event.index), true);
  view.setUint32(4, Math.max(0, Math.round(event.deviceTimeMs)) >>> 0, true);
  view.setUint16(8, u16(event.concentricMs), true);
  view.setUint16(10, u16(event.eccentricMs), true);
  view.setUint16(12, u16(event.meanVelocity * 1000), true);
  view.setUint16(14, u16(event.peakVelocity * 1000), true);
  view.setUint8(16, Math.max(0, Math.min(255, Math.round(event.romPercent))));
  view.setUint8(17, event.flags & 0xff);
  view.setUint16(18, u16(event.pauseMs), true);
  return bytes;
}

// ---------------------------------------------------------------------------
// Mesures brutes de l'accéléromètre (version 2)
// ---------------------------------------------------------------------------

/** Paquet de mesures brutes décodé : horodatage de la première mesure et période. */
export interface AccelPacket {
  sequence: number;
  firstSampleMs: number;
  periodMs: number;
  /** Accélérations en g (x, y, z), dans l'ordre. */
  samples: [number, number, number][];
}

export const ACCEL_HEADER_LENGTH = 10;
/** Nombre de mesures par paquet envoyé par le firmware de référence. */
export const ACCEL_SAMPLES_PER_PACKET = 10;

/**
 * Paquet AccelPacket (10 + 6 × n octets ; 70 octets pour n = 10) :
 *  0  u8  version (2)
 *  1  u8  type (0x02)
 *  2  u16 numéro de paquet (pour repérer les pertes)
 *  4  u32 horodatage boîtier de la première mesure (ms)
 *  8  u8  nombre de mesures n
 *  9  u8  période entre deux mesures (ms), ex. 10 pour 100 Hz
 * 10  n × (i16 x, i16 y, i16 z) en milli-g
 */
export function decodeAccelPacket(bytes: Uint8Array): AccelPacket {
  if (bytes.length < ACCEL_HEADER_LENGTH) throw new Error(`Paquet de mesures trop court (${bytes.length} octets)`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!ACCEPTED_VERSIONS.has(view.getUint8(0))) throw new Error(`Version de protocole non prise en charge : ${view.getUint8(0)}`);
  if (view.getUint8(1) !== PACKET_TYPE.accel) throw new Error('Type de paquet inattendu');
  const count = view.getUint8(8);
  if (bytes.length < ACCEL_HEADER_LENGTH + count * 6) throw new Error('Paquet de mesures incomplet');
  const samples: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const o = ACCEL_HEADER_LENGTH + i * 6;
    samples.push([view.getInt16(o, true) / 1000, view.getInt16(o + 2, true) / 1000, view.getInt16(o + 4, true) / 1000]);
  }
  return {
    sequence: view.getUint16(2, true),
    firstSampleMs: view.getUint32(4, true),
    periodMs: view.getUint8(9) || 10,
    samples,
  };
}

/** Inverse de decodeAccelPacket — utilisé par le simulateur et les tests. */
export function encodeAccelPacket(packet: AccelPacket): Uint8Array {
  const bytes = new Uint8Array(ACCEL_HEADER_LENGTH + packet.samples.length * 6);
  const view = new DataView(bytes.buffer);
  const i16 = (g: number) => Math.max(-32768, Math.min(32767, Math.round(g * 1000)));
  view.setUint8(0, PROTOCOL_VERSION);
  view.setUint8(1, PACKET_TYPE.accel);
  view.setUint16(2, packet.sequence & 0xffff, true);
  view.setUint32(4, Math.max(0, Math.round(packet.firstSampleMs)) >>> 0, true);
  view.setUint8(8, packet.samples.length);
  view.setUint8(9, Math.max(1, Math.min(255, Math.round(packet.periodMs))));
  packet.samples.forEach(([x, y, z], i) => {
    const o = ACCEL_HEADER_LENGTH + i * 6;
    view.setInt16(o, i16(x), true);
    view.setInt16(o + 2, i16(y), true);
    view.setInt16(o + 4, i16(z), true);
  });
  return bytes;
}

/** Statut (4 octets) : version, batterie %, état, réservé. */
export function decodeStatus(bytes: Uint8Array): DeviceStatus {
  return {
    version: bytes[0] ?? 0,
    batteryPercent: Math.min(100, bytes[1] ?? 0),
    state: (bytes[2] ?? 0) as DeviceState,
  };
}

export function encodeControl(opcode: ControlOpcode, args: number[] = []): Uint8Array {
  return Uint8Array.from([opcode, ...args.map((a) => a & 0xff)]);
}

// ---------------------------------------------------------------------------
// Base64 (react-native-ble-plx échange les valeurs en base64)
// ---------------------------------------------------------------------------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    buffer = (buffer << 6) | B64.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tempo
// ---------------------------------------------------------------------------

/** Tempo « excentrique-pause bas-concentrique-pause haut » en secondes, ex. 3-1-1-0. */
export interface Tempo {
  eccentric: number;
  bottomPause: number;
  concentric: number;
  topPause: number;
}

/** Accepte « 3-1-1-0 », « 3110 » ou « 3/1/1/0 ». « X » (explosif) vaut 0,5 s. */
export function parseTempo(value?: string | null): Tempo | null {
  if (!value) return null;
  const raw = value.trim().toUpperCase();
  const parts = /^[0-9X]{4}$/.test(raw) ? raw.split('') : raw.split(/[-/ ]+/);
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (p === 'X' ? 0.5 : Number(p)));
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 20)) return null;
  const [eccentric, bottomPause, concentric, topPause] = nums;
  return { eccentric, bottomPause, concentric, topPause };
}

export const formatTempo = (t: Tempo) =>
  [t.eccentric, t.bottomPause, t.concentric, t.topPause].map((n) => (n === 0.5 ? 'X' : String(n))).join('-');

/**
 * Respect du tempo pour une rep, 0–100.
 * 100 = durées excentrique et concentrique conformes à ±10 % ; la note baisse
 * proportionnellement à l'écart relatif.
 */
export function tempoAdherence(rep: Pick<RepEvent, 'eccentricMs' | 'concentricMs'>, target: Tempo): number {
  const score = (measuredMs: number, targetS: number) => {
    if (targetS <= 0.5) return 1; // « X » ou 0 : on ne pénalise pas un mouvement rapide
    const error = Math.abs(measuredMs / 1000 - targetS) / targetS;
    return Math.max(0, 1 - Math.max(0, error - 0.1));
  };
  return Math.round(((score(rep.eccentricMs, target.eccentric) + score(rep.concentricMs, target.concentric)) / 2) * 100);
}
