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

// Interface pour les icônes de trophées
export interface TrophyIcon {
  category: TrophyCategory;
  tier: TrophyTier;
  url: string;
}

// URLs des icônes de trophées par catégorie et niveau
export const trophyIcons: Record<string, Record<string, string>> = {
  // Icônes pour les trophées de progression
  [TrophyCategory.PROGRESSION]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/8345/8345183.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/8345/8345184.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/8345/8345185.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/8345/8345186.png'
  },
  
  // Icônes pour les trophées de force
  [TrophyCategory.FORCE]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2936/2936886.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2936/2936887.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2936/2936888.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2936/2936889.png'
  },
  
  // Icônes pour les trophées de répétitions
  [TrophyCategory.REPETITIONS]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2548/2548374.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2548/2548375.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2548/2548376.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2548/2548377.png'
  },
  
  // Icônes pour les trophées de volume
  [TrophyCategory.VOLUME]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/3112/3112946.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/3112/3112947.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/3112/3112948.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/3112/3112949.png'
  },

  // Icônes pour les trophées de consistance
  [TrophyCategory.CONSISTANCE]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2548/2548390.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2548/2548391.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2548/2548392.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2548/2548393.png'
  },

  // Icônes pour les trophées de performance
  [TrophyCategory.PERFORMANCE]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2936/2936886.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2936/2936887.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2936/2936888.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2936/2936889.png'
  },

  // Icônes pour les trophées de temps
  [TrophyCategory.TEMPS]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/3068/3068620.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/3068/3068621.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/3068/3068622.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/3068/3068623.png'
  },
  
  // Icônes pour les trophées de motivation
  [TrophyCategory.MOTIVATION]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2548/2548500.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2548/2548501.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2548/2548502.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2548/2548503.png'
  },
  
  // Icônes pour les trophées de spécialisation
  [TrophyCategory.SPECIALISATION]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/3112/3112950.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/3112/3112951.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/3112/3112952.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/3112/3112953.png'
  },
  
  // Icônes pour les trophées d'intensité
  [TrophyCategory.INTENSITE]: {
    [TrophyTier.BRONZE]: 'https://cdn-icons-png.flaticon.com/512/2548/2548430.png',
    [TrophyTier.SILVER]: 'https://cdn-icons-png.flaticon.com/512/2548/2548431.png',
    [TrophyTier.GOLD]: 'https://cdn-icons-png.flaticon.com/512/2548/2548432.png',
    [TrophyTier.PLATINUM]: 'https://cdn-icons-png.flaticon.com/512/2548/2548433.png'
  }
};

// Fonction pour obtenir l'URL de l'icône d'un trophée
export const getTrophyIconUrl = (category: TrophyCategory, tier: TrophyTier): string => {
  try {
    return trophyIcons[category][tier];
  } catch (error) {
    // Retourner une icône par défaut en cas d'erreur
    return 'https://cdn-icons-png.flaticon.com/512/3112/3112946.png';
  }
};