// Système d'icônes de trophées pour l'application MyRep
// Ce fichier contient les URLs des icônes de trophées pour différentes catégories et niveaux

// Définir les enums ici pour éviter les dépendances circulaires
export enum TrophyCategory {
  PROGRESSION = 'Progression',
  FORCE = 'Force',
  REPETITIONS = 'Répétitions',
  VOLUME = 'Volume',
  INTENSITE = 'Intensité',
  CONSISTANCE = 'Consistance',
  PERFORMANCE = 'Performance',
  SPECIALISATION = 'Spécialisation',
  TEMPS = 'Temps',
  MOTIVATION = 'Motivation'
}

export enum TrophyTier {
  BRONZE = 'Bronze',
  SILVER = 'Silver',
  GOLD = 'Gold',
  PLATINUM = 'Platinum'
}

/**
 * Les icônes étaient auparavant des images Flaticon chargées depuis Internet.
 * Elles sont désormais dessinées localement par components/TrophyBadge.tsx.
 * Conservé pour la compatibilité des trophées déjà stockés sur l'appareil.
 */
export const getTrophyIconUrl = (_category: TrophyCategory, _tier: TrophyTier): string => '';
