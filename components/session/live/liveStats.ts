/**
 * Chiffres affichés pendant la série, calculés à partir des reps réellement détectées.
 * Mêmes seuils que le moteur de décision (setDecision.ts).
 */
import { REP_FLAGS, type RepEvent } from '../../device/protocol';
import { THRESHOLDS } from '../../device/setDecision';

export const LIVE_COLORS = {
  deep: '#192D19',
  card: 'rgba(255,255,255,0.07)',
  line: 'rgba(255,255,255,0.10)',
  text: '#FFFFFF',
  soft: '#A8C3A8',
  pale: '#C6DBC6',
  good: '#34C759',
  goodSoft: '#8BAD8B',
  warn: '#FF9500',
  bad: '#FF3B30',
};

export type RepTone = 'good' | 'tired' | 'heavy' | 'partial';

export interface LiveRep {
  index: number;
  velocity: number;
  romPercent: number;
  partial: boolean;
  /** Perte de vitesse par rapport à la meilleure rep, %. */
  lossPercent: number;
  tone: RepTone;
  concentricMs: number;
  eccentricMs: number;
}

export interface LiveStats {
  reps: LiveRep[];
  last: LiveRep | null;
  bestVelocity: number;
  lossPercent: number;
  tip: string;
  tipTone: RepTone | 'idle';
}

export const toneColor = (tone: RepTone | 'idle') =>
  tone === 'partial' || tone === 'tired' ? LIVE_COLORS.warn : tone === 'heavy' ? LIVE_COLORS.bad : tone === 'good' ? LIVE_COLORS.good : LIVE_COLORS.pale;

export const fmtSpeed = (v: number) => v.toFixed(2).replace('.', ',');

export function liveStats(events: RepEvent[]): LiveStats {
  const best = events.reduce((m, e) => Math.max(m, e.meanVelocity), 0);
  const reps: LiveRep[] = events.map((e, i) => {
    const partial = (e.flags & REP_FLAGS.partial) !== 0;
    const lossPercent = best > 0 ? Math.max(0, Math.round(((best - e.meanVelocity) / best) * 100)) : 0;
    const tone: RepTone = partial ? 'partial' : lossPercent >= THRESHOLDS.heavyLoss - 10 ? 'heavy' : lossPercent >= THRESHOLDS.easyLoss ? 'tired' : 'good';
    return { index: i + 1, velocity: e.meanVelocity, romPercent: e.romPercent, partial, lossPercent, tone, concentricMs: e.concentricMs, eccentricMs: e.eccentricMs };
  });
  const last = reps[reps.length - 1] ?? null;
  const lossPercent = last?.lossPercent ?? 0;
  let tip = 'Le boîtier compte dès ta première montée.';
  let tipTone: LiveStats['tipTone'] = 'idle';
  if (last?.partial) {
    tip = 'Demi-rep : descends jusqu’à la zone verte.';
    tipTone = 'partial';
  } else if (last && last.tone === 'heavy') {
    tip = 'Ça ralentit fort : 1 à 2 reps maximum.';
    tipTone = 'heavy';
  } else if (last && last.tone === 'tired') {
    tip = 'La fatigue monte : garde la technique.';
    tipTone = 'tired';
  } else if (last) {
    tip = 'Vitesse stable — continue comme ça.';
    tipTone = 'good';
  }
  return { reps, last, bestVelocity: best, lossPercent, tip, tipTone };
}
