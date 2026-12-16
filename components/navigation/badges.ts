/** Choix des pastilles de la barre de navigation (calcul pur, testé). */
import { colors } from '../../constants/theme';

export interface TabBadges {
  /** Nom de l'onglet → couleur de la pastille (absente : pas de pastille). */
  [routeName: string]: string | undefined;
}

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Calcul pur, testable : quelles pastilles afficher. */
export function badgesFor(
  history: { date: string }[],
  latestTrophyAt: string | null,
  trophiesSeenAt: string | null,
  now = new Date(),
): TabBadges {
  const badges: TabBadges = {};
  if (history.length > 0 && !history.some((h) => isSameDay(new Date(h.date), now))) badges.index = colors.warning;
  if (latestTrophyAt && (!trophiesSeenAt || new Date(latestTrophyAt) > new Date(trophiesSeenAt))) badges.profile = colors.success;
  return badges;
}

