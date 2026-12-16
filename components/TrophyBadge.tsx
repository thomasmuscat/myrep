/**
 * Icône de trophée dessinée localement (remplace les images Flaticon chargées depuis
 * Internet : licence non vérifiée et icônes absentes hors connexion).
 */
import { Activity, Award, Clock, Crown, Dumbbell, Flame, Gauge, Medal, Repeat, Target, TrendingUp, Trophy, Zap } from 'lucide-react-native';
import { TrophyCategory, TrophyTier } from './TrophyIcons';

export const TROPHY_TIER_COLORS: Record<TrophyTier, string> = {
  [TrophyTier.BRONZE]: '#CD7F32',
  [TrophyTier.SILVER]: '#A8A9AD',
  [TrophyTier.GOLD]: '#E0B000',
  [TrophyTier.PLATINUM]: '#648564',
};

const CATEGORY_ICONS: Record<TrophyCategory, typeof Trophy> = {
  [TrophyCategory.PROGRESSION]: TrendingUp,
  [TrophyCategory.FORCE]: Dumbbell,
  [TrophyCategory.REPETITIONS]: Repeat,
  [TrophyCategory.VOLUME]: Activity,
  [TrophyCategory.INTENSITE]: Flame,
  [TrophyCategory.CONSISTANCE]: Target,
  [TrophyCategory.PERFORMANCE]: Zap,
  [TrophyCategory.SPECIALISATION]: Medal,
  [TrophyCategory.TEMPS]: Clock,
  [TrophyCategory.MOTIVATION]: Award,
  [TrophyCategory.BOITIER]: Gauge,
};

export default function TrophyBadge({ category, tier, size = 28 }: { category: TrophyCategory; tier: TrophyTier; size?: number }) {
  const Icon = tier === TrophyTier.PLATINUM ? Crown : CATEGORY_ICONS[category] ?? Trophy;
  return <Icon size={size} color={TROPHY_TIER_COLORS[tier] ?? TROPHY_TIER_COLORS[TrophyTier.BRONZE]} strokeWidth={2.2} />;
}
