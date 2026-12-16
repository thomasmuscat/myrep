/**
 * Barre de navigation MyRep.
 *
 * Garde l'identité actuelle (barre flottante arrondie, vert foncé, bouton MPI rehaussé avec
 * l'éclair, libellés Ibrand affichés seulement sur l'onglet actif) et ajoute :
 * - une encoche dessinée sous le bouton MPI ;
 * - une pastille qui glisse sous l'onglet actif (ressort) ;
 * - l'icône active qui remonte, le bouton MPI qui monte et s'entoure d'un anneau doré qui pulse ;
 * - une vibration légère à chaque changement d'onglet (plus marquée sur le MPI) ;
 * - des pastilles de notification (séance du jour, nouveau trophée).
 * Les animations sont coupées quand le téléphone demande de réduire les animations.
 */
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Zap } from 'lucide-react-native';
import type { Tabs } from 'expo-router';
import { colors } from '../../constants/theme';
import { TAB_BAR_HEIGHT, barPath } from './MyRepTabBar.shape';
import type { TabBadges } from './badges';

export { TAB_BAR_HEIGHT };

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const RAISE = 30; // place au-dessus de la barre pour le bouton MPI
const MPI_SIZE = 60;
const PILL_W = 56;
const SPRING = { damping: 14, stiffness: 180, mass: 0.7 };
const MPI_ROUTE = 'power-index';

const tap = (strong: boolean) => {
  if (Platform.OS === 'web') return;
  (strong ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.selectionAsync()).catch(() => {});
};

export default function MyRepTabBar({ state, descriptors, emitter, navigateToTab, insets, badges = {} }: TabBarProps & { badges?: TabBadges }) {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const count = state.routes.length;
  const tabW = width / Math.max(1, count);
  const focusedName = state.routes[state.index]?.name;
  const mpiFocused = focusedName === MPI_ROUTE;

  const pillX = useSharedValue(0);
  useEffect(() => {
    if (!width) return;
    const target = state.index * tabW + (tabW - PILL_W) / 2;
    pillX.value = reduceMotion ? target : withSpring(target, SPRING);
  }, [state.index, tabW, width, reduceMotion, pillX]);
  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
    opacity: withTiming(mpiFocused ? 0 : 1, { duration: 180 }),
  }));

  const press = (routeKey: string, routeName: string, focused: boolean) => {
    const event = emitter.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) {
      tap(routeName === MPI_ROUTE);
      navigateToTab(routeKey);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: (Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 12) + 4 }]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <>
          <Svg width={width} height={TAB_BAR_HEIGHT} style={styles.bar} pointerEvents="none">
            <Path d={barPath(width)} fill="rgba(25,45,25,0.97)" />
            <Path d={barPath(width)} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
          </Svg>
          <Animated.View pointerEvents="none" style={[styles.pill, pillStyle]} />
        </>
      )}

      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const isMpi = route.name === MPI_ROUTE;
          const color = focused ? '#FFFFFF' : 'rgba(255,255,255,0.62)';
          const icon = options.tabBarIcon?.({ focused, color, size: 22 });
          return (
            <Pressable
              key={route.key}
              // La place du MPI dans la rangée ne sert qu'à toucher sous le bouton rehaussé :
              // le bouton rond est le seul onglet « MPI » annoncé aux lecteurs d'écran.
              accessible={!isMpi}
              focusable={!isMpi}
              importantForAccessibility={isMpi ? 'no-hide-descendants' : 'auto'}
              accessibilityRole={isMpi ? undefined : 'tab'}
              accessibilityState={isMpi ? undefined : { selected: focused }}
              accessibilityLabel={isMpi ? undefined : label}
              onPress={() => press(route.key, route.name, focused)}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.tab, pressed && !isMpi && styles.pressed]}
            >
              {isMpi ? (
                <TabLabel label={label} focused={focused} reduceMotion={reduceMotion} style={styles.mpiLabel} />
              ) : (
                <>
                  <LiftedIcon focused={focused} reduceMotion={reduceMotion}>{icon}</LiftedIcon>
                  <TabLabel label={label} focused={focused} reduceMotion={reduceMotion} />
                  {badges[route.name] && !focused ? (
                    <View style={[styles.badge, { backgroundColor: badges[route.name] }]} />
                  ) : null}
                </>
              )}
            </Pressable>
          );
        })}
      </View>

      {width > 0 && (
        <MpiButton
          left={width / 2 - MPI_SIZE / 2}
          focused={mpiFocused}
          reduceMotion={reduceMotion}
          onPress={() => {
            const route = state.routes.find((r) => r.name === MPI_ROUTE);
            if (route) press(route.key, route.name, mpiFocused);
          }}
        />
      )}
    </View>
  );
}

function LiftedIcon({ focused, reduceMotion, children }: { focused: boolean; reduceMotion: boolean; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion ? (focused ? -2 : 4) : withSpring(focused ? -2 : 4, SPRING) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function TabLabel({ label, focused, reduceMotion, style }: { label: string; focused: boolean; reduceMotion: boolean; style?: object }) {
  const animated = useAnimatedStyle(() => {
    const opacity = focused ? 1 : 0;
    const scale = focused ? 1 : 0.8;
    return reduceMotion
      ? { opacity, transform: [{ scale }] }
      : { opacity: withTiming(opacity, { duration: 200 }), transform: [{ scale: withSpring(scale, SPRING) }] };
  });
  return <Animated.Text numberOfLines={1} style={[styles.label, style, animated]}>{label}</Animated.Text>;
}

function MpiButton({ left, focused, reduceMotion, onPress }: { left: number; focused: boolean; reduceMotion: boolean; onPress: () => void }) {
  const lift = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    lift.value = reduceMotion ? (focused ? 1 : 0) : withSpring(focused ? 1 : 0, SPRING);
    if (focused && !reduceMotion) {
      pulse.value = 0;
      pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
    } else {
      cancelAnimation(pulse);
      pulse.value = 0;
    }
  }, [focused, reduceMotion, lift, pulse]);

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * lift.value }, { scale: 1 + 0.06 * lift.value }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: focused ? 0.55 * (1 - pulse.value) : 0,
    transform: [{ translateY: -6 * lift.value }, { scale: 1 + 0.55 * pulse.value }],
  }));

  return (
    <View pointerEvents="box-none" style={[styles.mpiSlot, { left }]}>
      <Animated.View pointerEvents="none" style={[styles.mpiRing, ringStyle]} />
      <Animated.View style={buttonStyle}>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="MPI"
          accessibilityState={{ selected: focused }}
          onPress={onPress}
          style={({ pressed }) => [styles.mpiButton, focused && styles.mpiButtonFocused, pressed && styles.pressed]}
        >
          <Zap size={28} color="#FFFFFF" strokeWidth={2.4} fill={focused ? '#FFD700' : 'transparent'} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: '5%',
    right: '5%',
    height: TAB_BAR_HEIGHT + RAISE,
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: RAISE,
    shadowColor: '#192D19',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  pill: {
    position: 'absolute',
    top: RAISE + 9,
    left: 0,
    width: PILL_W,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(139,173,139,0.24)',
  },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: RAISE,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pressed: { transform: [{ scale: 0.9 }] },
  label: {
    fontFamily: 'Ibrand',
    fontSize: 11,
    color: '#FFFFFF',
    marginTop: 2,
  },
  mpiLabel: { marginTop: 30 },
  badge: {
    position: 'absolute',
    top: 12,
    left: '50%',
    marginLeft: 7,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.primaryDeep,
  },
  mpiSlot: {
    position: 'absolute',
    top: 6,
    width: MPI_SIZE,
    height: MPI_SIZE,
  },
  mpiRing: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: MPI_SIZE,
    height: MPI_SIZE,
    borderRadius: MPI_SIZE / 2,
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  mpiButton: {
    width: MPI_SIZE,
    height: MPI_SIZE,
    borderRadius: MPI_SIZE / 2,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#192D19',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 12,
  },
  mpiButtonFocused: {
    backgroundColor: colors.primaryDark,
    shadowColor: '#FFD700',
    shadowOpacity: 0.45,
    shadowRadius: 14,
  },
});
