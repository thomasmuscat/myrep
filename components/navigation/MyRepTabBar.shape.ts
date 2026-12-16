/** Forme de la barre de navigation (calcul pur, testé sans React Native). */
export const TAB_BAR_HEIGHT = 64;

/** Contour de la barre avec l'encoche centrale pour le bouton MPI. */
export function barPath(width: number, height = TAB_BAR_HEIGHT): string {
  const r = height / 2;
  const c = width / 2;
  return [
    `M${r},0`,
    `H${c - 46}`,
    `C${c - 36},0 ${c - 34},4 ${c - 32},10`,
    `A33,33 0 0 0 ${c + 32},10`,
    `C${c + 34},4 ${c + 36},0 ${c + 46},0`,
    `H${width - r}`,
    `A${r},${r} 0 0 1 ${width - r},${height}`,
    `H${r}`,
    `A${r},${r} 0 0 1 ${r},0`,
    'Z',
  ].join(' ');
}

