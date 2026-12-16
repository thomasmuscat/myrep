/**
 * Vue 4 — Mode distance : téléphone posé loin (par terre, sur le rack). Chiffre géant, et tout
 * l'écran s'allume à chaque rep : vert = complète, orange = demi-rep, rouge = ça ralentit trop.
 */
import { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, AccessibilityInfo } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { fonts } from '../../../constants/theme';
import { LIVE_COLORS as C, fmtSpeed, type LiveStats } from './liveStats';

const FLASH_MS = 700;
const R = 140;
const CIRC = 2 * Math.PI * R;

interface Props {
  visible: boolean;
  onClose: () => void;
  stats: LiveStats;
  count: number;
  target: number;
  title: string;
}

export default function DistanceView({ visible, onClose, stats, count, target, title }: Props) {
  const [flash, setFlash] = useState<'good' | 'partial' | 'heavy' | null>(null);
  const seen = useRef(stats.reps.length);
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduceMotion.current = v)).catch(() => {});
  }, []);

  useEffect(() => {
    if (stats.reps.length <= seen.current) {
      seen.current = stats.reps.length;
      return;
    }
    seen.current = stats.reps.length;
    const last = stats.last;
    if (!last || reduceMotion.current) return;
    setFlash(last.partial ? 'partial' : last.tone === 'heavy' ? 'heavy' : 'good');
    const t = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(t);
  }, [stats.reps.length, stats.last]);

  const bg = flash === 'good' ? C.good : flash === 'partial' ? C.warn : flash === 'heavy' ? C.bad : C.deep;
  const fg = flash === 'good' || flash === 'partial' ? '#0E2A12' : '#FFFFFF';
  const dark = fg !== '#FFFFFF';
  const frac = target > 0 ? Math.min(1, count / target) : 0;
  const last = stats.last;
  const sub = !last
    ? 'Commence quand tu veux'
    : last.partial
      ? 'Demi-rep — descends plus bas'
      : last.tone === 'heavy'
        ? 'Ça ralentit — 1 ou 2 reps'
        : 'Rep complète';

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait']}>
      <View style={[styles.screen, { backgroundColor: bg }]}>
        <View style={styles.top}>
          <Text style={[styles.brand, { color: fg }]}>MyRep</Text>
          <Text style={[styles.title, { color: fg }]} numberOfLines={1}>{title}</Text>
          <TouchableOpacity onPress={onClose} style={[styles.close, { borderColor: dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)' }]} accessibilityRole="button" accessibilityLabel="Quitter le mode distance">
            <X size={22} color={fg} />
          </TouchableOpacity>
        </View>

        <View style={styles.ringBox}>
          <Svg width={R * 2 + 24} height={R * 2 + 24} style={StyleSheet.absoluteFill}>
            <Circle cx={R + 12} cy={R + 12} r={R} fill="none" stroke={dark ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.12)'} strokeWidth={16} />
            {target > 0 && (
              <Circle cx={R + 12} cy={R + 12} r={R} fill="none" stroke={dark ? '#1A1A1A' : '#8BAD8B'} strokeWidth={16} strokeLinecap="round" strokeDasharray={`${CIRC * frac} ${CIRC}`} transform={`rotate(-90 ${R + 12} ${R + 12})`} />
            )}
          </Svg>
          <Text style={[styles.count, { color: fg }]} accessibilityLabel={`${count} répétitions`}>{count}</Text>
          {target > 0 && <Text style={[styles.target, { color: fg }]}>sur {target}</Text>}
        </View>

        <View style={styles.bottom}>
          <Text style={[styles.speed, { color: fg }]}>{last ? `${fmtSpeed(last.velocity)} m/s` : 'Prêt'}</Text>
          <Text style={[styles.sub, { color: fg }]}>{sub}</Text>
        </View>

        <View style={styles.dots}>
          {Array.from({ length: Math.max(target, stats.reps.length, 1) }, (_, i) => {
            const r = stats.reps[i];
            const color = !r ? (dark ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.15)') : r.partial ? C.warn : r.tone === 'heavy' ? '#FF6B63' : dark ? '#1A1A1A' : '#8BAD8B';
            return <View key={i} style={[styles.dotBar, { backgroundColor: color }]} />;
          })}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 40, justifyContent: 'space-between', alignItems: 'center' },
  top: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { fontFamily: fonts.title, fontSize: 24 },
  title: { flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 15 },
  close: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ringBox: { width: R * 2 + 24, height: R * 2 + 24, alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: fonts.bold, fontSize: 170, lineHeight: 180, letterSpacing: -6 },
  target: { fontFamily: fonts.bold, fontSize: 22, opacity: 0.85 },
  bottom: { alignItems: 'center', gap: 6 },
  speed: { fontFamily: fonts.bold, fontSize: 44 },
  sub: { fontFamily: fonts.semibold, fontSize: 22, opacity: 0.9 },
  dots: { width: '100%', flexDirection: 'row', gap: 6 },
  dotBar: { flex: 1, height: 14, borderRadius: 7 },
});
