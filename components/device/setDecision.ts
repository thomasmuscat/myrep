/**
 * Moteur de décision MyRep : que faire à la série suivante, d'après le boîtier.
 *
 * Règles fixes de l'entraînement basé sur la vitesse, appliquées après chaque série :
 *   - amplitude incomplète / demi-répétitions → corriger la technique (et alléger) ;
 *   - objectif de répétitions manqué → baisser la charge ;
 *   - répétitions qui ralentissent fortement en fin de série → charge trop lourde ;
 *   - fatigue qui monte d'une série à l'autre → garder la charge, plus de repos ;
 *   - vitesse rapide et stable sur toutes les séries → monter la charge.
 *
 * Fonctionne pour toutes les formules et sans connexion. Avec la formule Premium, Claude
 * reçoit cette décision et l'explique ou la nuance (sans pouvoir proposer plus lourd
 * quand le moteur conseille de garder ou de baisser).
 */
import { roundLoad } from '../programPlan';
import type { SetSensorSummary } from './setAnalysis';

export type Verdict = 'increase' | 'keep' | 'decrease' | 'technique';

export interface DecisionSet {
  reps: number;
  weight: number;
  sensor?: SetSensorSummary;
}

export interface SetDecisionInput {
  /** Série qui vient d'être faite. */
  reps: number;
  targetReps: number | null;
  loadKg: number;
  sensor?: SetSensorSummary | null;
  /** Séries précédentes du même exercice, dans cette séance. */
  previous: DecisionSet[];
}

export interface SetDecision {
  verdict: Verdict;
  /** Phrase courte affichée en titre. */
  title: string;
  /** Ce que le boîtier a observé, en clair. */
  signals: string[];
  /** Charge conseillée pour la série suivante (null = garder la même). */
  nextWeightKg: number | null;
  /** Au poids du corps : répétitions conseillées (null = inchangé). */
  nextReps: number | null;
  /** Repos à ajouter au repos prévu (s). */
  extraRestSeconds: number;
  /** Basée sur les mesures du boîtier, ou seulement sur les répétitions. */
  basis: 'sensor' | 'reps';
}

/** Seuils (en %) — modifiables ici si l'expérience du boîtier réel le demande. */
export const THRESHOLDS = {
  /** Part de demi-répétitions à partir de laquelle on corrige la technique. */
  partialRatio: 0.3,
  /** Amplitude moyenne minimale (% de la calibration). */
  minRom: 85,
  /** Perte de vitesse dans la série : charge trop lourde au-delà. */
  heavyLoss: 40,
  /** Perte de vitesse : fatigue qui monte au-delà. */
  fatigueLoss: 25,
  /** Perte de vitesse : série « facile » en dessous. */
  easyLoss: 20,
  /** Perte de vitesse : série très facile en dessous. */
  veryEasyLoss: 10,
  /** Les 2 dernières reps à moins de X % de la meilleure = décrochage de fin de série. */
  lateDrop: 30,
  /** Baisse de vitesse moyenne depuis la 1re série au-delà de laquelle la fatigue s'accumule. */
  betweenSetsDrop: 15,
};

const pct = (n: number) => `${Math.round(n)} %`;

/** Variation de charge arrondie, avec au moins un cran (2,5 kg, ou 1 kg sous 10 kg). */
function adjustLoad(loadKg: number, change: number): number | null {
  if (loadKg <= 0 || change === 0) return null;
  const step = loadKg < 10 ? 1 : 2.5;
  let next = roundLoad(loadKg * (1 + change));
  if (change > 0 && next <= loadKg) next = loadKg + step;
  if (change < 0 && next >= loadKg) next = Math.max(0, loadKg - step);
  return next === loadKg ? null : next;
}

export function decideNextSet(input: SetDecisionInput): SetDecision {
  const { reps, loadKg, previous } = input;
  const target = input.targetReps && input.targetReps > 0 ? input.targetReps : null;
  const missed = target ? Math.max(0, target - reps) : 0;
  const exceeded = target ? Math.max(0, reps - target) : 0;
  const s = input.sensor ?? null;
  const signals: string[] = [];

  // --- Observations du boîtier -------------------------------------------------
  let lateDrop = 0;
  let betweenDrop = 0;
  let partialRatio = 0;
  const prevSensors = previous.map((p) => p.sensor).filter((x): x is SetSensorSummary => !!x);

  if (s) {
    const v = s.repVelocities;
    if (v.length >= 3 && s.bestVelocity > 0) {
      const lastTwo = (v[v.length - 1] + v[v.length - 2]) / 2;
      lateDrop = Math.max(0, (1 - lastTwo / s.bestVelocity) * 100);
      if (lateDrop >= THRESHOLDS.lateDrop) {
        signals.push(`Les dernières répétitions ont nettement ralenti (−${pct(lateDrop)} par rapport à la meilleure).`);
      }
    }
    signals.push(
      `Perte de vitesse dans la série : ${pct(s.velocityLossPercent)}` +
        (s.velocityLossPercent < THRESHOLDS.easyLoss ? ' (vitesse stable).' : s.velocityLossPercent >= THRESHOLDS.heavyLoss ? ' (très proche de l\'échec).' : '.'),
    );
    partialRatio = s.reps > 0 ? s.partialReps / s.reps : 0;
    if (s.partialReps > 0) signals.push(`${s.partialReps} demi-répétition${s.partialReps > 1 ? 's' : ''} détectée${s.partialReps > 1 ? 's' : ''} (amplitude ${pct(s.romPercent)}).`);
    else if (s.romPercent < THRESHOLDS.minRom) signals.push(`Amplitude moyenne incomplète : ${pct(s.romPercent)}.`);
    if (s.bounceReps > 0) signals.push(`Rebond en bas du mouvement sur ${s.bounceReps} répétition${s.bounceReps > 1 ? 's' : ''}.`);
    if (s.swayReps > 0) signals.push(`Balancement sur ${s.swayReps} répétition${s.swayReps > 1 ? 's' : ''}.`);
    if (s.tempoScore !== null && s.tempoScore < 70) signals.push(`Tempo peu respecté (${pct(s.tempoScore)}).`);

    const first = prevSensors[0];
    if (first && first.meanVelocity > 0) {
      betweenDrop = Math.max(0, (1 - s.meanVelocity / first.meanVelocity) * 100);
      if (betweenDrop >= THRESHOLDS.betweenSetsDrop) {
        signals.push(`Vitesse moyenne en baisse de ${pct(betweenDrop)} depuis la 1re série.`);
      } else if (prevSensors.length > 0) {
        signals.push('Vitesse maintenue depuis la 1re série.');
      }
    }
  }
  if (missed > 0) signals.push(`Objectif manqué : ${reps} répétition${reps > 1 ? 's' : ''} sur ${target}.`);
  else if (target && exceeded > 0) signals.push(`Objectif dépassé : ${reps} répétitions pour ${target} prévues.`);

  const make = (
    verdict: Verdict,
    title: string,
    change: number,
    extraRestSeconds = 0,
  ): SetDecision => {
    const bodyweight = loadKg <= 0;
    const repsDelta = verdict === 'increase' ? 2 : verdict === 'decrease' ? -2 : 0;
    return {
      verdict,
      title,
      signals,
      nextWeightKg: bodyweight ? null : adjustLoad(loadKg, change),
      nextReps: bodyweight && repsDelta && target ? Math.max(1, target + repsDelta) : null,
      extraRestSeconds,
      basis: s ? 'sensor' : 'reps',
    };
  };

  // --- Décision, de la plus prioritaire à la moins prioritaire ------------------
  if (s && (partialRatio >= THRESHOLDS.partialRatio || s.romPercent < THRESHOLDS.minRom - 5)) {
    return make('technique', 'Amplitude incomplète : allège un peu et va chercher toute l\'amplitude', -0.05);
  }
  if (missed >= 3) return make('decrease', 'Objectif nettement manqué : baisse la charge', -0.1, 30);
  if (missed >= 1) return make('decrease', 'Objectif manqué : baisse légèrement la charge', -0.05, 30);

  if (!s) {
    if (exceeded >= 2) return make('increase', 'Objectif dépassé : tu peux monter la charge', 0.025);
    return make('keep', target ? 'Objectif atteint : garde la même charge' : 'Garde la même charge', 0);
  }

  if (s.velocityLossPercent >= THRESHOLDS.heavyLoss || lateDrop >= THRESHOLDS.heavyLoss) {
    return make('decrease', 'Fin de série trop lente : la charge est trop lourde', -0.05, 30);
  }
  if (s.velocityLossPercent >= THRESHOLDS.fatigueLoss || lateDrop >= THRESHOLDS.lateDrop || betweenDrop >= THRESHOLDS.betweenSetsDrop) {
    return make('keep', 'La fatigue monte : garde la charge et récupère un peu plus', 0, 30);
  }

  const allPreviousEasy = prevSensors.every((p) => p.velocityLossPercent < THRESHOLDS.easyLoss && p.partialReps === 0);
  if (s.velocityLossPercent < THRESHOLDS.easyLoss && allPreviousEasy) {
    const veryEasy = s.velocityLossPercent < THRESHOLDS.veryEasyLoss
      && prevSensors.every((p) => p.velocityLossPercent < THRESHOLDS.veryEasyLoss);
    if (prevSensors.length === 0 && !veryEasy) {
      return make('keep', 'Bonne série, vitesse stable : confirme sur la suivante', 0);
    }
    return make(
      'increase',
      prevSensors.length > 0 ? 'Rapide sur toutes les séries : tu peux monter la charge' : 'Série très facile : tu peux monter la charge',
      veryEasy && prevSensors.length > 0 ? 0.05 : 0.025,
    );
  }

  return make('keep', 'Bonne série : garde la même charge', 0);
}

/** Version transmise à Claude (formule Premium). */
export const decisionPayload = (d: SetDecision) => ({
  verdict: d.verdict,
  title: d.title,
  signals: d.signals,
  next_weight_kg: d.nextWeightKg,
  next_reps: d.nextReps,
  extra_rest_seconds: d.extraRestSeconds,
  basis: d.basis,
});
