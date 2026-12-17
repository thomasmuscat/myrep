/**
 * Amplitude de référence d'une série : « la hauteur d'une rep complète » pour cet exercice.
 *
 * Méthode (aucune étape de calibration) :
 * 1. Une rep complète est un mouvement que l'on RÉPÈTE : on cherche la plus grande amplitude
 *    confirmée par au moins une autre rep de hauteur voisine (± 20 %). Un mouvement isolé plus
 *    grand (sortir la barre, la reposer, une mesure qui s'emballe) n'est confirmé par rien : il est
 *    écarté.
 * 2. La référence est la médiane des reps « pleines » : celles entre 70 % et 120 % de cette amplitude.
 *    Les demi-reps (en dessous) n'abaissent donc pas la référence, et la médiane absorbe le bruit
 *    de mesure d'une rep à l'autre.
 * 3. Tant que la série n'a pas 2 reps semblables, on part de la référence mémorisée pour cet
 *    exercice (séances précédentes), sinon du plus grand mouvement vu.
 * 4. Si la série est nettement plus courte que la référence mémorisée (< 60 %) :
 *    - avec seulement 2 reps semblables, on garde la référence mémorisée : ce sont des demi-reps ;
 *    - avec 3 reps semblables ou plus, c'est un AUTRE mouvement (autre exercice sous le même nom,
 *      capteur déplacé, autre personne) : on prend la hauteur mesurée. Sinon toute la série serait
 *      jetée ou comptée en demi-reps (bug vu sur des pompes après des squats).
 */

/** Écart toléré entre deux reps « de même hauteur ». */
export const SAME_HEIGHT_TOLERANCE = 0.2;
/** Une rep au-dessus de cette fraction de l'amplitude confirmée compte dans le groupe des reps pleines. */
export const FULL_GROUP_RATIO = 0.7;
/** En dessous de cette fraction de la référence mémorisée, toute la série est en demi-reps. */
export const SHORT_SET_RATIO = 0.6;

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Nombre de reps semblables qu'il faut pour préférer la série à la référence mémorisée. */
export const OVERRIDE_GROUP_SIZE = 3;

/** Groupe des reps pleines de la série : hauteur (médiane) et nombre de reps, ou null. */
export function confirmedGroup(amplitudes: number[], tolerance = SAME_HEIGHT_TOLERANCE): { median: number; size: number } | null {
  const sorted = amplitudes.filter((a) => a > 0).sort((a, b) => b - a);
  for (let i = 0; i < sorted.length - 1; i++) {
    const anchor = sorted[i];
    if (sorted[i + 1] >= anchor * (1 - tolerance)) {
      const group = sorted.filter((a) => a >= anchor * FULL_GROUP_RATIO && a <= anchor * (1 + tolerance));
      return { median: median(group), size: group.length };
    }
  }
  return null;
}

/** Amplitude des reps complètes de la série, ou null s'il n'y a pas encore 2 reps semblables. */
export function confirmedReference(amplitudes: number[], tolerance = SAME_HEIGHT_TOLERANCE): number | null {
  const sorted = amplitudes.filter((a) => a > 0).sort((a, b) => b - a);
  for (let i = 0; i < sorted.length - 1; i++) {
    const anchor = sorted[i];
    // La rep juste en dessous est-elle « de la même hauteur » ?
    if (sorted[i + 1] >= anchor * (1 - tolerance)) {
      const group = sorted.filter((a) => a >= anchor * FULL_GROUP_RATIO && a <= anchor * (1 + tolerance));
      return median(group);
    }
  }
  return null;
}

/** Référence à utiliser pour classer les reps d'une série. */
export function referenceFor(amplitudes: number[], prior: number | null): number | null {
  const group = confirmedGroup(amplitudes);
  const known = prior && prior > 0 ? prior : null;
  if (group === null) return known ?? (amplitudes.length ? Math.max(...amplitudes) : null);
  if (known && group.median < known * SHORT_SET_RATIO && group.size < OVERRIDE_GROUP_SIZE) return known;
  return group.median;
}
