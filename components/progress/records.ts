/**
 * Records récents, tirés de l'historique (calcul pur, testé) :
 * - RECORD : nouvelle charge maximale sur un exercice ;
 * - VITESSE : à charge égale, la barre n'est jamais montée aussi vite (boîtier, +3 % au moins) ;
 * - PROPRE : séance d'au moins 3 séries mesurées sans aucune demi-rep.
 */
import type { WorkoutHistory } from '../WorkoutStorage';
import { normalizeExercise } from '../velocityProfile';

export type RecordKind = 'RECORD' | 'VITESSE' | 'PROPRE';

export interface RecentRecord {
  kind: RecordKind;
  exercise: string;
  detail: string;
  date: string;
}

const fmtV = (v: number) => v.toFixed(2).replace('.', ',');

export function recentRecords(history: WorkoutHistory[], limit = 5): RecentRecord[] {
  const chronological = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const bestWeight = new Map<string, number>();
  const bestVelocity = new Map<string, number>();
  const out: RecentRecord[] = [];

  for (const entry of chronological) {
    let sensorSets = 0;
    let partials = 0;
    for (const ex of entry.exercises ?? []) {
      const key = normalizeExercise(ex.name);
      const sets = ex.performed_sets ?? [];
      const heaviest = sets.length ? Math.max(...sets.map((s) => s.weight || 0)) : ex.weight || 0;
      const prev = bestWeight.get(key);
      if (heaviest > 0 && prev !== undefined && heaviest > prev) {
        const set = sets.find((s) => s.weight === heaviest);
        out.push({ kind: 'RECORD', exercise: ex.name, detail: `${heaviest} kg${set ? ` × ${set.reps}` : ''}`, date: entry.date });
      }
      if (heaviest > 0) bestWeight.set(key, Math.max(prev ?? 0, heaviest));

      for (const s of sets) {
        const sensor = s.sensor;
        if (!sensor || sensor.source === 'simulator' || !(s.weight > 0) || !(sensor.bestVelocity > 0)) continue;
        sensorSets++;
        partials += sensor.partialReps ?? 0;
        const vKey = `${key}@${s.weight}`;
        const prevV = bestVelocity.get(vKey);
        if (prevV !== undefined && sensor.bestVelocity >= prevV * 1.03) {
          out.push({ kind: 'VITESSE', exercise: ex.name, detail: `${s.weight} kg à ${fmtV(sensor.bestVelocity)} m/s`, date: entry.date });
        }
        bestVelocity.set(vKey, Math.max(prevV ?? 0, sensor.bestVelocity));
      }
    }
    if (sensorSets >= 3 && partials === 0) {
      out.push({ kind: 'PROPRE', exercise: 'Série parfaite', detail: `aucune demi-rep sur ${sensorSets} séries`, date: entry.date });
    }
  }
  return out.reverse().slice(0, limit);
}

/** Jours du mois (lundi en premier) avec leur intensité : 0 rien, 1 séance légère, 2 lourde. */
export function monthGrid(history: WorkoutHistory[], year: number, month: number) {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const volumes = new Map<number, number>();
  for (const h of history) {
    const d = new Date(h.date);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;
    const v = h.exercises.reduce((s, ex) => s + (ex.performed_sets ?? []).reduce((t, set) => t + set.reps * (set.weight || 0), 0), 0) || 1;
    volumes.set(d.getDate(), (volumes.get(d.getDate()) ?? 0) + v);
  }
  const values = [...volumes.values()].sort((a, b) => a - b);
  const median = values.length ? values[Math.floor(values.length / 2)] : 0;
  const cells: ({ day: number; level: 0 | 1 | 2 } | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d++) {
    const v = volumes.get(d);
    cells.push({ day: d, level: v === undefined ? 0 : v >= median && values.length > 1 ? 2 : 1 });
  }
  return { cells, sessions: volumes.size };
}
