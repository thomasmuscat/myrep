/**
 * Démarrage animé (≈ 3,8 s), dans la continuité de l'écran de démarrage natif (fond vert, R blanc) :
 * 1. le R fait une répétition (descente puis montée) pendant qu'un anneau se remplit, comme le
 *    compteur de reps de la séance (petite vibration quand la rep est « comptée ») ;
 * 2. « My » et « ep » glissent autour du R, le point apparaît : le logo MyRep. se forme ;
 * 3. « Chaque rep compte. » ;
 * 4. sortie en tunnel : le R grossit pendant qu'un cercle clair s'ouvre depuis son centre.
 * Avec « Réduire les animations » activé : le logo s'affiche directement, sans mouvement.
 */
import { useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts } from '../constants/theme';

const DURATION = 3800;
const RING_R = 80;
const RING_LEN = 2 * Math.PI * RING_R;
/** Moment où le logo est complet (fraction de DURATION) : écran affiché avec Réduire les animations. */
const FORMED = 0.6;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Key = readonly [number, number];
/** Valeur à l'instant t (0–1) entre des étapes [instant, valeur], adoucie entre deux étapes. */
function kf(t: number, keys: readonly Key[], easing: 'inOut' | 'in' = 'inOut'): number {
  'worklet';
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const x = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
      const e = easing === 'in' ? x * x * x : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      return v0 + (v1 - v0) * e;
    }
  }
  return keys[keys.length - 1][1];
}

export default function AnimatedSplash() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  // Le cercle clair doit couvrir tout l'écran depuis le centre.
  const revealScale = (Math.hypot(width, height) / 60) * 1.1;

  useEffect(() => {
    const done = () => router.replace('/auth');
    if (reduceMotion) {
      t.value = FORMED;
      const timer = setTimeout(done, 1100);
      return () => clearTimeout(timer);
    }
    // La rep est « comptée » quand l'anneau se ferme.
    const haptic = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), DURATION * 0.27);
    t.value = withDelay(120, withTiming(0.94, { duration: DURATION * 0.94, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(done)();
    }));
    return () => clearTimeout(haptic);
  // Exécution unique au montage (valeurs animées stables).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  const rStyle = useAnimatedStyle(() => {
    const v = t.value;
    const scale = v < 0.7 ? kf(v, [[0.3, 1.5], [0.42, 1]]) : kf(v, [[0.7, 1], [0.84, 26]], 'in');
    const y = kf(v, [[0.09, 0], [0.19, 9], [0.26, -5], [0.3, 0]]);
    return { opacity: kf(v, [[0.74, 1], [0.84, 0]]), transform: [{ translateY: y }, { scale }] };
  });
  const myStyle = useAnimatedStyle(() => ({
    opacity: kf(t.value, [[0.32, 0], [0.44, 1], [0.7, 1], [0.77, 0]]),
    transform: [{ translateX: kf(t.value, [[0.32, 22], [0.44, 0], [0.7, 0], [0.77, -8]]) }],
  }));
  const epStyle = useAnimatedStyle(() => ({
    opacity: kf(t.value, [[0.32, 0], [0.44, 1], [0.7, 1], [0.77, 0]]),
    transform: [{ translateX: kf(t.value, [[0.32, -22], [0.44, 0], [0.7, 0], [0.77, 8]]) }],
  }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: kf(t.value, [[0.38, 0], [0.44, 1], [0.7, 1], [0.77, 0]]),
    transform: [{ scale: kf(t.value, [[0.38, 0], [0.44, 1.6], [0.5, 1]]) }],
  }));
  const tagStyle = useAnimatedStyle(() => ({
    opacity: kf(t.value, [[0.46, 0], [0.56, 1], [0.7, 1], [0.76, 0]]),
    transform: [{ translateY: kf(t.value, [[0.46, 8], [0.56, 0]]) }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: kf(t.value, [[0.3, 1], [0.4, 0]]),
    transform: [{ scale: kf(t.value, [[0.3, 1], [0.4, 1.35]]) }],
  }));
  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: kf(t.value, [[0.08, RING_LEN], [0.28, 0]]),
  }));
  const revealStyle = useAnimatedStyle(() => ({
    transform: [{ scale: kf(t.value, [[0.74, 0], [0.88, revealScale]], 'in') }],
  }));

  return (
    <View style={styles.container} accessible accessibilityLabel="MyRep. Chaque rep compte.">
      <Animated.View style={[styles.reveal, revealStyle]} />

      <Animated.View style={[styles.ring, ringStyle]} pointerEvents="none">
        <Svg width={190} height={190} viewBox="0 0 190 190">
          <Circle cx={95} cy={95} r={RING_R} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={3} />
          <AnimatedCircle
            cx={95}
            cy={95}
            r={RING_R}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${RING_LEN}`}
            animatedProps={ringProps}
            transform="rotate(-90 95 95)"
          />
        </Svg>
      </Animated.View>

      <View style={styles.word}>
        <Animated.Text style={[styles.logo, myStyle]}>My</Animated.Text>
        <Animated.Text style={[styles.logo, rStyle]}>R</Animated.Text>
        <Animated.Text style={[styles.logo, epStyle]}>ep</Animated.Text>
        <Animated.Text style={[styles.logo, styles.dot, dotStyle]}>.</Animated.Text>
      </View>

      <Animated.Text style={[styles.tagline, tagStyle]}>Chaque rep compte.</Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  reveal: { position: 'absolute', width: 60, height: 60, borderRadius: 30, backgroundColor: colors.background, transform: [{ scale: 0 }] },
  ring: { position: 'absolute', width: 190, height: 190 },
  word: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 90 },
  logo: { fontFamily: fonts.title, fontSize: 64, lineHeight: 80, color: '#FFFFFF', letterSpacing: -1 },
  dot: { color: '#C6DBC6' },
  tagline: { position: 'absolute', top: '50%', marginTop: 56, fontFamily: fonts.bold, fontSize: 19, letterSpacing: 0.2, color: '#FFFFFF' },
});
