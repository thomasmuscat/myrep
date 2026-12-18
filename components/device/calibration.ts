/**
 * Étalonnage d'un exercice : « je fais N reps, l'app sait qu'il y en a N ».
 *
 * Déroulé (écran Labo) : le boîtier est posé sur la charge, 2 s immobile, puis N reps, puis
 * « Terminer » (ou arrêt tout seul après quelques secondes d'immobilité). Ici, on cherche dans cet
 * enregistrement :
 * 1. les N plus grandes montées (les reps ; les gestes plus petits sont la mise en place) et on
 *    vérifie qu'elles se ressemblent ;
 * 2. les réglages du comptage qui retrouvent EXACTEMENT ces N reps, sans fausse demi-rep. On garde
 *    le réglage au milieu de la plage qui marche (le plus robuste), pas un réglage limite ;
 * 3. l'amplitude d'une rep (référence pour les demi-reps).
 * Plusieurs étalonnages d'un même exercice se combinent (médiane des 5 derniers).
 */
import { MotionFilter } from './motionFilter';
import { CycleRepDetector, CYCLE_SETTINGS } from './cycleDetector';
import { finalizeSetEvents } from './setAnalysis';
import { REP_FLAGS, type RepEvent } from './protocol';
import type { AccelSample, DetectorTuning } from './repDetector';

export interface CalibrationResult {
  exercise: string;
  expectedReps: number;
  /** Reps retrouvées avec les réglages retenus (= expectedReps si réussi). */
  foundReps: number;
  ok: boolean;
  quality: 'bonne' | 'moyenne' | 'à refaire';
  /** Amplitude d'une rep (m, corrigée). */
  romM: number | null;
  /** Écart entre reps (coefficient de variation, 0,1 = 10 %). */
  spread: number | null;
  meanVelocity: number | null;
  tuning: DetectorTuning | null;
  /** Explication pour l'écran. */
  message: string;
  at: string;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Montées (bas → haut) de la position filtrée, avec un seuil très bas pour tout voir. */
export function upSwings(samples: AccelSample[], minSwingM = 0.02): number[] {
  const f = new MotionFilter();
  const p = samples.map((s) => f.step(s).p);
  const swings: number[] = [];
  let lo = Infinity, hi = -Infinity, dir: 0 | 1 | -1 = 0;
  for (const x of p) {
    if (dir >= 0) {
      if (x > hi) hi = x;
      if (hi - x >= minSwingM) {
        if (dir === 1 && Number.isFinite(lo)) swings.push(hi - lo);
        dir = -1; lo = x;
      }
    }
    if (dir <= 0) {
      if (x < lo) lo = x;
      if (x - lo >= minSwingM) { dir = 1; hi = x; }
    }
  }
  if (dir === 1 && Number.isFinite(lo) && hi - lo >= minSwingM) swings.push(hi - lo);
  return swings;
}

function run(samples: AccelSample[], tuning: DetectorTuning | null, referenceRomM: number | null): RepEvent[] {
  const reps: RepEvent[] = [];
  const det = new CycleRepDetector({ tuning, referenceRomM, onRep: (e) => reps.push(e) });
  for (let i = 0; i < samples.length; i += 10) det.push(samples.slice(i, i + 10));
  det.flush();
  return finalizeSetEvents(reps);
}

const RATIOS = [0.15, 0.18, 0.21, 0.24, 0.27, 0.3, 0.33, 0.36, 0.4, 0.45, 0.5];
const MINS = [0.03, 0.04, 0.05, 0.06];

export function calibrate(samples: AccelSample[], expectedReps: number, exercise: string, now = new Date()): CalibrationResult {
  const base = { exercise, expectedReps, at: now.toISOString() };
  const fail = (message: string, foundReps = 0): CalibrationResult => ({
    ...base, foundReps, ok: false, quality: 'à refaire', romM: null, spread: null, meanVelocity: null, tuning: null, message,
  });
  if (samples.length < 200) return fail('Enregistrement trop court : recommence en faisant tes reps après le signal.');

  // 1. Les N plus grandes montées = les reps.
  const swings = upSwings(samples).sort((a, b) => b - a);
  if (swings.length < expectedReps) {
    return fail(`Je ne vois que ${swings.length} mouvement${swings.length > 1 ? 's' : ''} net${swings.length > 1 ? 's' : ''} sur ${expectedReps}. Vérifie que le boîtier est bien fixé sur la charge, puis recommence.`, swings.length);
  }
  // Mouvements « nets » : au moins 60 % des plus grands. S'il y en a moins que N, la série ne
  // contient pas les reps annoncées (ou le boîtier a mal capté) : on ne règle rien.
  const anchor = median(swings.slice(0, Math.ceil(expectedReps / 2)));
  const nets = swings.filter((x) => x >= anchor * 0.6).length;
  if (nets < expectedReps) {
    return fail(`Je ne vois que ${nets} mouvement${nets > 1 ? 's' : ''} net${nets > 1 ? 's' : ''} de même hauteur sur ${expectedReps}. Fais des reps complètes et régulières, boîtier bien fixé sur la charge, puis recommence.`, nets);
  }
  const reps = swings.slice(0, expectedReps);
  const typicalFilteredM = median(reps);
  const next = swings[expectedReps] ?? 0;
  const smallest = reps[reps.length - 1];
  const consistent = smallest >= typicalFilteredM * 0.6;
  const separated = next < typicalFilteredM * 0.6;

  // 2. Réglages qui retrouvent exactement N reps, sans fausse demi-rep.
  const good: { r: number; m: number; events: RepEvent[]; partial: number }[] = [];
  for (const m of MINS) {
    if (m > typicalFilteredM * 0.6) continue;
    for (const r of RATIOS) {
      const events = run(samples, { hysteresisRatio: r, minHysteresisM: m, typicalFilteredM }, null);
      const partial = events.filter((e) => e.flags & REP_FLAGS.partial).length;
      if (events.length === expectedReps) good.push({ r, m, events, partial });
    }
  }
  if (!good.length) {
    const fallback = run(samples, null, null);
    return fail(
      consistent
        ? `Le comptage trouve ${fallback.length} rep${fallback.length > 1 ? 's' : ''} au lieu de ${expectedReps}, quels que soient les réglages. Exporte cet enregistrement pour qu'on l'analyse.`
        : 'Tes reps ont des hauteurs trop différentes. Refais-les complètes, à la même amplitude.',
      fallback.length,
    );
  }
  // De préférence sans fausse demi-rep ; puis le seuil minimal le plus élevé qui marche (résiste
  // mieux au bruit), puis le ratio du milieu de la plage.
  const clean = good.filter((g) => g.partial === 0);
  const pool = clean.length ? clean : good;
  const mBest = Math.max(...pool.map((g) => g.m));
  const forM = pool.filter((g) => g.m === mBest).sort((a, b) => a.r - b.r);
  const pick = forM[Math.floor(forM.length / 2)];
  const tuning: DetectorTuning = { hysteresisRatio: pick.r, minHysteresisM: pick.m, typicalFilteredM: Math.round(typicalFilteredM * 1000) / 1000 };

  const roms = pick.events.map((e) => e.romM ?? 0).filter((x) => x > 0);
  const romM = median(roms);
  const mean = roms.reduce((s, x) => s + x, 0) / roms.length;
  const spread = Math.sqrt(roms.reduce((s, x) => s + (x - mean) ** 2, 0) / roms.length) / mean;
  const meanVelocity = pick.events.reduce((s, e) => s + e.meanVelocity, 0) / pick.events.length;
  const wide = forM.length >= 3 || good.length >= 6; // beaucoup de réglages marchent : marge confortable
  const quality: CalibrationResult['quality'] = consistent && separated && wide && spread < 0.15 && clean.length > 0 ? 'bonne' : 'moyenne';
  return {
    ...base,
    foundReps: expectedReps,
    ok: true,
    quality,
    romM: Math.round(romM * 1000) / 1000,
    spread: Math.round(spread * 100) / 100,
    meanVelocity: Math.round(meanVelocity * 100) / 100,
    tuning,
    message:
      quality === 'bonne'
        ? `${expectedReps} reps retrouvées, de hauteur régulière. Le comptage est réglé pour cet exercice.`
        : !clean.length
          ? `${expectedReps} reps retrouvées, mais certaines paraissent plus courtes que les autres. Refais un étalonnage avec des reps bien complètes pour affiner.`
          : !separated
          ? `${expectedReps} reps retrouvées, mais un geste de mise en place leur ressemble. Un 2e étalonnage rendra le réglage plus sûr.`
          : `${expectedReps} reps retrouvées. Réglage enregistré ; un 2e étalonnage le rendra plus sûr.`,
  };
}

/** Réglage effectif d'un exercice à partir de ses derniers étalonnages réussis (médianes). */
export function combineCalibrations(results: CalibrationResult[]): { tuning: DetectorTuning; romM: number; count: number } | null {
  const ok = results.filter((r) => r.ok && r.tuning && r.romM).slice(-5);
  if (!ok.length) return null;
  return {
    tuning: {
      hysteresisRatio: median(ok.map((r) => r.tuning!.hysteresisRatio)),
      minHysteresisM: median(ok.map((r) => r.tuning!.minHysteresisM)),
      typicalFilteredM: median(ok.map((r) => r.tuning!.typicalFilteredM)),
    },
    romM: median(ok.map((r) => r.romM!)),
    count: ok.length,
  };
}

/** Réglages par défaut (sans étalonnage), pour comparaison. */
export const DEFAULT_TUNING = { hysteresisRatio: CYCLE_SETTINGS.hysteresisRatio, minHysteresisM: CYCLE_SETTINGS.minHysteresisM } as const;
