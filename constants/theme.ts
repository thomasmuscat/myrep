/**
 * Thème MyRep — reprend la palette et les polices existantes de l'application.
 *
 * - Vert MyRep (#648564) comme couleur d'accent, déclinaisons déjà utilisées dans l'app.
 * - Ibrand : logo et titres. Inter : textes courants et chiffres.
 *
 * Tout nouvel écran ou composant doit utiliser ces valeurs plutôt que des couleurs en dur.
 */
export const colors = {
  primary: '#648564',
  primaryDark: '#4E6B4E',
  primaryDeep: '#192D19', // fond de la barre d'onglets
  primarySoft: 'rgba(100, 133, 100, 0.1)',
  primaryTint: '#E8F5E9',
  sage: ['#8BAD8B', '#A8C3A8', '#C6DBC6', '#D8E8D8', '#B8D0B8'] as const,

  background: '#F5F5F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F9F9F9',
  border: '#F0F0F0',
  borderStrong: '#E0E0E0',

  text: '#1A1A1A',
  textSecondary: '#6B7280',
  textMuted: '#8E8E93',
  textOnPrimary: '#FFFFFF',

  success: '#34C759',
  warning: '#FF9500',
  danger: '#FF3B30',
  info: '#5AC8FA',
  gold: '#FFD700',
} as const;

export const fonts = {
  /** Logo et titres. */
  title: 'Ibrand',
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

/** Dégradé utilisé à la place des photos de fond externes (Pexels, Imgur, Unsplash). */
export const heroGradient = ['#2F4A2F', '#192D19'] as const;
