/**
 * 1RM estimé et proximité de l'échec : trois sources reliées.
 *
 * 1. LA VITESSE DE MONTÉE, rep par rep (boîtier) → combien de reps il te restait (« reps en
 *    réserve »). Une rep maximale monte toujours à peu près à la même vitesse pour un exercice
 *    donné (vitesse minimale, ex. 0,30 m/s au squat). On regarde de combien la barre ralentit à
 *    chaque rep, et combien de reps il faudrait encore pour tomber à cette vitesse. Une rep qui
 *    monte à cette vitesse, ou une rep ratée (incomplète et plus lente) = échec atteint.
 * 2. LES REPS FAITES (10 reps à l'échec, ou 8 reps + 2 en réserve…) → 1RM par les formules
 *    classiques (moyenne Epley / Brzycki), avec ou sans boîtier : sans boîtier, seules les séries
 *    que tu as notées « à l'échec » servent.
 * 3. LE PROFIL CHARGE-VITESSE (velocityProfile.ts) → 1RM sans aller à l'échec.
 *
 * Les deux 1RM (reps et vitesse) sont fusionnés selon leur précision : plus une source est sûre
 * (échec confirmé, peu de reps, beaucoup de charges différentes), plus elle pèse. Quand elles ne
 * sont pas d'accord, l'écart lui-même est une information (séries arrêtées loin de l'échec, ou
 * fatigue).
 */
import type { WorkoutHistory } from '../WorkoutStorage';
import { estimateOneRm, minimalVelocity, normalizeExercise, velocityPoints, type OneRmEstimate } from '../velocityProfile';

// ---------------------------------------------------------------------------
// 1. Reps en réserve d'après la vitesse
// ---------------------------------------------------------------------------

export interface RepReserve {
  /** Reps qu'il restait avant l'échec (0 = échec atteint), null si on ne peut pas le dire. */
  reps: number | null;
  /** Au moins ce nombre de reps en réserve (barre qui ne ralentit pas encore). */
  atLeast?: number;
  failure: boolean;
  confidence: 'haute' | 'moyenne' | 'faible';
  /** Texte court pour l'écran. */
  label: string;
}

/** Marge au-dessus de la vitesse d'une rep max sous laquelle on considère l'échec atteint. */
const FAILURE_MARGIN = 1.15;
/** Près de l'échec, la barre ralentit de plus en plus vite : l'extrapolation linéaire surestime. */
const NONLINEAR_FACTOR = 0.8;

export function estimateReserve(velocities: number[], exercise: string, partial: boolean[] = []): RepReserve | null {
  const n = velocities.length;
  if (!n) return null;
  const mvt = minimalVelocity(exercise);
  const last = velocities[n - 1];
  const prevFull = [...velocities.slice(0, -1)].reverse().find((_, i) => !partial[n - 2 - i]);

  if (last <= mvt * FAILURE_MARGIN) {
    return { reps: 0, failure: true, confidence: 'haute', label: 'Échec atteint' };
  }
  // Dernière rep incomplète ET nettement plus lente que la précédente : rep ratée.
  if (partial[n - 1] && prevFull !== undefined && last < prevFull * 0.85) {
    return { reps: 0, failure: true, confidence: 'moyenne', label: 'Échec atteint (rep ratée)' };
  }

  const window = velocities.slice(-5);
  if (window.length >= 3) {
    const k = window.length;
    const mx = (k - 1) / 2;
    const my = window.reduce((s, v) => s + v, 0) / k;
    let sxy = 0, sxx = 0;
    window.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; });
    const slope = sxy / sxx; // m/s par rep
    if (slope < -0.005) {
      const reps = Math.max(0, Math.min(10, Math.round(((last - mvt) / -slope) * NONLINEAR_FACTOR)));
      return {
        reps,
        failure: reps === 0,
        confidence: reps <= 3 ? 'moyenne' : 'faible',
        label: reps === 0 ? 'Échec tout proche' : reps === 1 ? '≈ 1 rep en réserve' : `≈ ${reps} reps en réserve`,
      };
    }
    return { reps: null, atLeast: 4, failure: false, confidence: 'faible', label: 'Loin de l’échec' };
  }
  // 1 ou 2 reps : seule la vitesse absolue renseigne.
  if (last <= mvt + 0.08) return { reps: 1, failure: false, confidence: 'faible', label: '≈ 1 rep en réserve' };
  return null;
}

// ---------------------------------------------------------------------------
// 2. 1RM d'après les reps
// ---------------------------------------------------------------------------

/** Au-delà, les formules deviennent trop imprécises. */
export const MAX_REPS_FOR_ONE_RM = 15;

/** 1RM d'une série : charge × reps faites + reps en réserve (moyenne Epley et Brzycki). */
export function repsOneRm(loadKg: number, reps: number, reserve = 0): number | null {
  const total = reps + Math.max(0, reserve);
  if (!(loadKg > 0) || total < 1 || total > MAX_REPS_FOR_ONE_RM) return null;
  if (total === 1) return loadKg;
  const epley = loadKg * (1 + total / 30);
  const brzycki = loadKg * (36 / (37 - total));
  return (epley + brzycki) / 2;
}

// ---------------------------------------------------------------------------
// 3. Fusion
// ---------------------------------------------------------------------------

export interface RepsSource {
  kg: number;
  errorKg: number;
  sets: number;
  /** Série la plus parlante, pour l'expliquer : « 10 × 80 kg à l'échec ». */
  best: { loadKg: number; reps: number; reserve: number; failure: boolean; how: 'boîtier' | 'déclaré'; date: string };
}

export interface CombinedOneRm {
  kg: number;
  errorKg: number;
  method: 'vitesse' | 'reps' | 'combiné';
  velocity: OneRmEstimate | null;
  reps: RepsSource | null;
  /** Message quand les deux sources divergent nettement, sinon null. */
  insight: string | null;
}

const DAY = 86_400_000;
const roundTo = (x: number, step: number) => Math.round(x / step) * step;

interface Candidate { kg: number; sd: number; weight: number; info: RepsSource['best']; doubted: number | null }

function repsCandidates(history: WorkoutHistory[], exercise: string, now: Date, days: number): Candidate[] {
  const key = normalizeExercise(exercise);
  const since = now.getTime() - days * DAY;
  const out: Candidate[] = [];
  for (const entry of history) {
    for (const ex of entry.exercises ?? []) {
      if (normalizeExercise(ex.name) !== key) continue;
      for (const set of ex.performed_sets ?? []) {
        const date = set.completedAt || entry.date;
        const t = new Date(date).getTime();
        if (!(t >= since) || !(set.weight > 0) || !(set.reps > 0)) continue;
        if (set.sensor?.source === 'simulator') continue;
        let reserve: number | null = null;
        let failure = false;
        let how: 'boîtier' | 'déclaré' = 'boîtier';
        let extra = 0;
        let doubted: number | null = null;
        const r = set.sensor?.reserve;
        if (set.toFailure && r && !r.failure && r.reps !== null && r.reps >= 2) {
          // Cochée « à l'échec », mais la barre montait encore vite : on croit la vitesse.
          reserve = r.reps; doubted = r.reps;
          extra = 0.02 + 0.01 * Math.max(0, r.reps - 2);
        } else if (set.toFailure) {
          reserve = 0; failure = true; how = 'déclaré';
          extra = r?.failure ? 0 : 0.01; // échec confirmé par la vitesse : aucune marge en plus
        } else if (r && r.reps !== null) {
          reserve = r.reps; failure = r.failure;
          extra = failure ? 0 : 0.02 + 0.01 * Math.max(0, r.reps - 2);
        }
        if (reserve === null) continue;
        const kg = repsOneRm(set.weight, set.reps, reserve);
        if (kg === null) continue;
        const total = set.reps + reserve;
        const sdRel = 0.03 + 0.008 * total + extra;
        const ageDays = (now.getTime() - t) / DAY;
        out.push({
          kg,
          sd: kg * sdRel,
          weight: Math.exp(-ageDays / 21) / (sdRel * sdRel),
          info: { loadKg: set.weight, reps: set.reps, reserve, failure, how, date },
          doubted,
        });
      }
    }
  }
  return out;
}

/** 1RM estimé d'un exercice, en reliant la vitesse et les reps faites (6 semaines). */
export function combinedOneRm(history: WorkoutHistory[], exercise: string, now = new Date(), days = 42): CombinedOneRm | null {
  const velocity = estimateOneRm(velocityPoints(history), exercise, now);
  const candidates = repsCandidates(history, exercise, now, days);

  let reps: RepsSource | null = null;
  if (candidates.length) {
    const wSum = candidates.reduce((s, c) => s + c.weight, 0);
    const kg = candidates.reduce((s, c) => s + c.kg * c.weight, 0) / wSum;
    // Les séries d'une même période se ressemblent : leur précision ne s'additionne pas tout à
    // fait. On garde celle de la meilleure série, un peu améliorée s'il y en a plusieurs.
    const bestSd = Math.min(...candidates.map((c) => c.sd));
    const errorKg = bestSd / Math.sqrt(Math.min(3, candidates.length));
    const best = [...candidates].sort((a, b) => a.sd - b.sd || b.info.date.localeCompare(a.info.date))[0];
    reps = { kg: roundTo(kg, 0.5), errorKg: Math.max(1, roundTo(errorKg, 0.5)), sets: candidates.length, best: best.info };
  }

  // Échec coché mais démenti par la vitesse (la plus récente) : c'est l'information la plus utile.
  const doubt = candidates.filter((c) => c.doubted !== null).sort((a, b) => b.info.date.localeCompare(a.info.date))[0];
  const doubtInsight = doubt
    ? `Série cochée « à l’échec » (${doubt.info.reps} × ${String(doubt.info.loadKg).replace('.', ',')} kg), mais la barre montait encore vite : il te restait ≈ ${doubt.doubted} reps. Ton 1RM en tient compte.`
    : null;

  if (!velocity && !reps) return null;
  if (!velocity) return { kg: reps!.kg, errorKg: reps!.errorKg, method: 'reps', velocity: null, reps, insight: doubtInsight };
  const vSd = Math.max(velocity.errorKg, velocity.kg * 0.03);
  if (!reps) return { kg: velocity.kg, errorKg: roundTo(vSd, 0.5), method: 'vitesse', velocity, reps: null, insight: doubtInsight };

  const wv = 1 / (vSd * vSd);
  const wr = 1 / (reps.errorKg * reps.errorKg);
  const kg = (velocity.kg * wv + reps.kg * wr) / (wv + wr);
  const errorKg = Math.sqrt(1 / (wv + wr));
  const gap = (velocity.kg - reps.kg) / reps.kg;
  let insight: string | null = doubtInsight;
  if (insight) {
    // déjà le message le plus parlant
  } else if (gap > 0.1) {
    insight = 'Ta vitesse annonce un max plus élevé que tes reps : tu t’arrêtes sans doute avant l’échec réel. Tu as de la marge.';
  } else if (gap < -0.1) {
    insight = 'Tes reps annoncent un max plus élevé que ta vitesse : bonne endurance de force, ou barre plus lente que d’habitude (fatigue ?).';
  }
  return {
    kg: roundTo(kg, 0.5),
    errorKg: Math.max(1, roundTo(errorKg, 0.5)),
    method: 'combiné',
    velocity,
    reps,
    insight,
  };
}

/** « 10 × 80 kg à l'échec », « 8 × 80 kg + 2 en réserve ». */
export function describeSet(best: RepsSource['best']): string {
  const load = `${String(best.loadKg).replace('.', ',')} kg`;
  if (best.failure) return `${best.reps} × ${load} à l’échec${best.how === 'déclaré' ? '' : ' (vu par le boîtier)'}`;
  return `${best.reps} × ${load} + ${best.reserve} en réserve`;
}
