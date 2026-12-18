/**
 * Enregistrements du mode labo : les mesures brutes d'une série, ce que TU as observé (tes
 * annotations « rep », « demi-rep », « parasite ») et ce que l'algorithme a décidé.
 *
 * Ces fichiers servent à régler l'algorithme sur de vraies données : on les rejoue dans
 * `CycleRepDetector` et on compare avec tes annotations (voir `scoreRecording` et
 * tests/lab-recordings.test.ts, qui rejoue automatiquement tout fichier placé dans
 * tests/recordings/).
 */
import { finalizeSetEvents } from './setAnalysis';
import type { AccelSample, MovementVerdict } from './repDetector';
import { CycleRepDetector } from './cycleDetector';
import { concentricDirectionFor } from './rawRepSource';
import type { RepEvent } from './protocol';
import { REP_FLAGS } from './protocol';

export type LabelKind = 'rep' | 'partial' | 'parasite';

export interface LabLabel {
  /** Temps du boîtier (ms) au moment où tu as appuyé. */
  t: number;
  kind: LabelKind;
}

export interface LabRecording {
  format: 'myrep-lab-1';
  createdAt: string;
  exercise: string;
  device: string;
  /** Mesures : [t (ms), x, y, z (g)]. */
  samples: [number, number, number, number][];
  labels: LabLabel[];
  /** Étalonnage : nombre de reps que la série contient (connu d'avance, sans annotations). */
  expectedReps?: number;
  kind?: 'calibration' | 'libre';
  /** Décisions de l'algorithme pendant l'enregistrement (pour mémoire). */
  detected: MovementVerdict[];
  notes?: string;
}

export function createRecording(exercise: string, device: string): LabRecording {
  return { format: 'myrep-lab-1', createdAt: new Date().toISOString(), exercise, device, samples: [], labels: [], detected: [] };
}

export function addSamples(recording: LabRecording, samples: AccelSample[]) {
  for (const s of samples) {
    recording.samples.push([Math.round(s.t), round4(s.x), round4(s.y), round4(s.z)]);
  }
}

const round4 = (v: number) => Math.round(v * 10000) / 10000;

export interface RecordingScore {
  /** Ce que tu as annoncé. */
  expectedReps: number;
  expectedPartials: number;
  /** Ce que l'algorithme trouve en rejouant l'enregistrement. */
  detectedReps: number;
  detectedPartials: number;
  /** Écart total (0 = parfait). */
  errors: number;
  reps: RepEvent[];
}

/** Rejoue un enregistrement dans l'algorithme et compare avec tes annotations. */
export function scoreRecording(recording: LabRecording): RecordingScore {
  const reps: RepEvent[] = [];
  const detector = new CycleRepDetector({
    concentricDirection: concentricDirectionFor(recording.exercise),
    onRep: (e) => reps.push(e),
  });
  const samples = recording.samples.map(([t, x, y, z]) => ({ t, x, y, z }));
  for (let i = 0; i < samples.length; i += 10) detector.push(samples.slice(i, i + 10));
  detector.flush();
  const finalReps = finalizeSetEvents(reps);

  const expectedReps = recording.expectedReps ?? recording.labels.filter((l) => l.kind === 'rep' || l.kind === 'partial').length;
  const expectedPartials = recording.labels.filter((l) => l.kind === 'partial').length;
  const detectedPartials = finalReps.filter((r) => (r.flags & REP_FLAGS.partial) !== 0).length;
  return {
    expectedReps,
    expectedPartials,
    detectedReps: reps.length,
    detectedPartials,
    errors: Math.abs(reps.length - expectedReps) + Math.abs(detectedPartials - expectedPartials),
    reps: finalReps,
  };
}
