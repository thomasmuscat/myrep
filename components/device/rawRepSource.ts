/**
 * Relie le flux brut de l'accéléromètre (paquets Bluetooth ou simulateur) à l'algorithme de
 * détection : un détecteur par série, amplitude de référence mémorisée par exercice.
 */
import type { AccelSample, DetectorTuning, MovementVerdict } from './repDetector';
import { CycleRepDetector } from './cycleDetector';
import type { AccelPacket, RepEvent } from './protocol';
import type { SetConfig } from './types';

/** Où l'on garde l'amplitude de référence apprise pour chaque exercice (en mètres). */
export interface ReferenceStore {
  get(exerciseName: string): number | null;
  set(exerciseName: string, romM: number): void;
  /** Toutes les amplitudes apprises (nom d'exercice en minuscules → mètres). */
  all?(): Record<string, number>;
  /** Oublie l'amplitude d'un exercice : elle sera réapprise à la prochaine série. */
  remove?(exerciseName: string): void;
}

export const memoryReferenceStore = (): ReferenceStore => {
  const map = new Map<string, number>();
  return {
    get: (name) => {
      const value = map.get(name.trim().toLowerCase());
      return value && value > 0 ? value : null;
    },
    set: (name, rom) => void map.set(name.trim().toLowerCase(), rom),
    all: () => Object.fromEntries([...map.entries()].filter(([, v]) => v > 0)),
    remove: (name) => void map.delete(name.trim().toLowerCase()),
  };
};

/**
 * Sens de l'effort : le boîtier est toujours fixé sur la CHARGE (barre, haltère, ou pile de poids
 * des machines et poulies). Comme la charge est soulevée contre la gravité, l'effort la fait
 * toujours MONTER, quel que soit l'exercice : tirage vertical ou horizontal, extension à la poulie,
 * presse… (la pile de poids monte dans tous les cas). Le détecteur sait gérer l'inverse (+1/-1),
 * au cas où un exercice l'exigerait un jour.
 */
export function concentricDirectionFor(_exerciseName: string): 1 | -1 {
  return 1;
}

/** Étalonnage d'un exercice (5 reps connues, voir calibration.ts), s'il y en a un. */
export interface CalibrationLookup {
  get(exerciseName: string): { tuning: DetectorTuning; romM: number } | null;
}

export interface RawRepSourceOptions {
  onRep: (event: RepEvent) => void;
  store: ReferenceStore;
  calibrations?: CalibrationLookup;
}

export class RawRepSource {
  private detector: CycleRepDetector | null = null;
  private exerciseName: string | null = null;
  private lastSequence: number | null = null;
  /** Paquets perdus pendant la série en cours (liaison Bluetooth faible). */
  lostPackets = 0;
  private sampleListeners = new Set<(samples: AccelSample[]) => void>();
  private verdictListeners = new Set<(verdict: MovementVerdict) => void>();

  constructor(private options: RawRepSourceOptions) {}

  /** Mesures brutes (mode labo). */
  onSamples(listener: (samples: AccelSample[]) => void) {
    this.sampleListeners.add(listener);
    return () => void this.sampleListeners.delete(listener);
  }

  /** Décision prise pour chaque mouvement (mode labo). */
  onVerdict(listener: (verdict: MovementVerdict) => void) {
    this.verdictListeners.add(listener);
    return () => void this.verdictListeners.delete(listener);
  }

  /** Amplitude de référence utilisée en ce moment (m), ou null. */
  get referenceRomM(): number | null {
    return this.detector?.referenceRomM ?? null;
  }

  get isSetActive() {
    return this.detector !== null;
  }

  startSet(config: SetConfig) {
    const name = config.exerciseName;
    this.exerciseName = name;
    this.lostPackets = 0;
    const calibration = this.options.calibrations?.get(name) ?? null;
    this.detector = new CycleRepDetector({
      concentricDirection: concentricDirectionFor(name),
      referenceRomM: this.options.store.get(name) ?? calibration?.romM ?? null,
      tuning: calibration?.tuning ?? null,
      onRep: (event) => this.options.onRep(event),
      onVerdict: (verdict) => this.verdictListeners.forEach((l) => l(verdict)),
      onReference: (rom) => this.options.store.set(name, rom),
    });
  }

  /** Fin de série : une répétition encore en attente de confirmation est comptée maintenant. */
  endSet() {
    this.detector?.flush();
    this.detector = null;
  }

  /** Oublie l'amplitude apprise pour cet exercice : elle sera réapprise sur les prochaines reps. */
  resetReference(exerciseName: string | null = this.exerciseName) {
    if (exerciseName) this.options.store.set(exerciseName, 0);
  }

  push(packet: AccelPacket) {
    if (this.lastSequence !== null) {
      const gap = (packet.sequence - this.lastSequence - 1 + 0x10000) & 0xffff;
      if (gap > 0 && gap < 1000) this.lostPackets += gap;
    }
    this.lastSequence = packet.sequence;
    const samples: AccelSample[] = packet.samples.map(([x, y, z], i) => ({
      t: packet.firstSampleMs + i * packet.periodMs,
      x,
      y,
      z,
    }));
    this.sampleListeners.forEach((l) => l(samples));
    this.detector?.push(samples);
  }
}
