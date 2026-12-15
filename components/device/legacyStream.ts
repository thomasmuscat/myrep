/**
 * Boîtier MyRep actuel (PCB v1.5, nRF52832 + LIS2DH12, firmware 1.3.x).
 *
 * Ce firmware n'utilise pas le protocole MyRep v2 : il envoie une mesure par notification, en texte,
 * sur le service 0x1234 / caractéristique 0x1235, environ 10 fois par seconde :
 *   « X:-30,Y:17,Z:85 »  (firmware 1.3.2, en milli-g)
 *   « -30;17;85 »        (prototype « MyRepProto »)
 *
 * Ce module transforme ce flux en paquets AccelPacket ordinaires, pour que l'algorithme de l'app
 * fonctionne sans rien changer :
 * - unité : déduite de la gravité mesurée (la norme au repos vaut 1 g, quelle que soit l'unité) ;
 * - horodatage : le texte n'en contient pas, on reconstruit une horloge régulière à partir du rythme
 *   d'arrivée (les notifications Bluetooth arrivent par paquets irréguliers) ;
 * - fréquence : les mesures sont ré-échantillonnées à 100 Hz (interpolation linéaire), la fréquence
 *   pour laquelle le détecteur est réglé.
 * Le firmware peut aussi envoyer directement des paquets binaires AccelPacket sur la même
 * caractéristique (premier octet = 2) : ils sont alors transmis tels quels.
 */
import { ACCEPTED_VERSIONS, PACKET_TYPE, decodeAccelPacket, type AccelPacket } from './protocol';

/** UUID 16 bits du firmware 1.3.x, écrits en 128 bits (forme renvoyée par le téléphone). */
export const LEGACY_UUIDS = {
  service: '00001234-0000-1000-8000-00805f9b34fb',
  accel: '00001235-0000-1000-8000-00805f9b34fb',
} as const;

const OUTPUT_PERIOD_MS = 10;
/** Nombre de mesures pour estimer la gravité (≈ 2 s à 10 Hz). */
const SCALE_SAMPLES = 20;
/** Au-delà de cet écart entre l'horloge reconstruite et l'arrivée réelle, on se recale. */
const RESYNC_MS = 1000;

/** Lit une mesure texte. Renvoie null si le message n'est pas une mesure. */
export function parseLegacyAccelText(text: string): [number, number, number] | null {
  const numbers = text.match(/-?\d+(?:\.\d+)?/g);
  if (!numbers || numbers.length !== 3) return null;
  const values = numbers.map(Number) as [number, number, number];
  return values.every(Number.isFinite) ? values : null;
}

const isBinaryPacket = (bytes: Uint8Array) =>
  bytes.length >= 2 && ACCEPTED_VERSIONS.has(bytes[0]) && bytes[1] === PACKET_TYPE.accel;

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export class LegacyAccelStream {
  private scale: number | null = null;
  private calibration: number[] = [];
  private pending: [number, number, number][] = [];
  /** Horloge reconstruite à partir du rythme d'arrivée. */
  private t0: number | null = null;
  private arrivals = 0;
  private periodMs = 100;
  private prev: { t: number; v: [number, number, number] } | null = null;
  private nextOutT = 0;
  private sequence = 0;
  /** Coupures détectées (liaison faible) : l'horloge a été recalée. */
  resyncs = 0;

  constructor(private emit: (packet: AccelPacket) => void) {}

  /** Période estimée entre deux mesures du boîtier (ms). */
  get samplePeriodMs() {
    return this.periodMs;
  }

  /** Une notification reçue de la caractéristique 0x1235. */
  pushNotification(bytes: Uint8Array, arrivalMs: number) {
    if (isBinaryPacket(bytes)) {
      this.emit(decodeAccelPacket(bytes));
      return;
    }
    const values = parseLegacyAccelText(String.fromCharCode(...Array.from(bytes)));
    if (values) this.pushRaw(values, arrivalMs);
  }

  /** Une mesure brute, dans l'unité du boîtier, reçue à l'heure `arrivalMs`. */
  pushRaw(values: [number, number, number], arrivalMs: number) {
    this.trackArrival(arrivalMs);
    if (this.scale === null) {
      // On attend d'avoir assez de mesures pour connaître l'unité (norme de la gravité).
      this.pending.push(values);
      const norm = Math.hypot(...values);
      if (norm > 0) this.calibration.push(norm);
      if (this.calibration.length < SCALE_SAMPLES) return;
      this.scale = 1 / median(this.calibration);
      const queued = this.pending;
      this.pending = [];
      queued.forEach((v) => this.addSample(v));
      return;
    }
    this.addSample(values);
  }

  private trackArrival(arrivalMs: number) {
    if (this.t0 === null) {
      this.t0 = arrivalMs;
      this.arrivals = 1;
      return;
    }
    const expected = this.t0 + this.arrivals * this.periodMs;
    if (Math.abs(arrivalMs - expected) > RESYNC_MS) {
      // Coupure ou grosse perte : on repart de l'heure d'arrivée.
      this.resyncs++;
      this.t0 = arrivalMs;
      this.arrivals = 1;
      this.prev = null;
      return;
    }
    this.arrivals++;
    if (this.arrivals > 10) {
      const estimate = (arrivalMs - this.t0) / (this.arrivals - 1);
      if (estimate >= 5 && estimate <= 200) this.periodMs = estimate;
    }
  }

  private addSample(raw: [number, number, number]) {
    const scale = this.scale ?? 0.001;
    const v: [number, number, number] = [raw[0] * scale, raw[1] * scale, raw[2] * scale];
    // Pas d'horodatage dans le texte : chaque mesure prend le créneau suivant de l'horloge.
    const t = this.prev ? this.prev.t + this.periodMs : (this.t0 ?? 0);
    const out: [number, number, number][] = [];
    if (!this.prev) {
      this.nextOutT = t;
    }
    const prev = this.prev ?? { t, v };
    const span = t - prev.t;
    while (this.nextOutT <= t) {
      const a = span > 0 ? (this.nextOutT - prev.t) / span : 1;
      out.push([prev.v[0] + (v[0] - prev.v[0]) * a, prev.v[1] + (v[1] - prev.v[1]) * a, prev.v[2] + (v[2] - prev.v[2]) * a]);
      this.nextOutT += OUTPUT_PERIOD_MS;
    }
    this.prev = { t, v };
    if (!out.length) return;
    this.emit({
      sequence: this.sequence,
      firstSampleMs: Math.round(this.nextOutT - out.length * OUTPUT_PERIOD_MS),
      periodMs: OUTPUT_PERIOD_MS,
      samples: out,
    });
    this.sequence = (this.sequence + 1) & 0xffff;
  }
}
