import { Redirect, Tabs } from 'expo-router';
import { House as Home, Dumbbell, History, User, Zap } from 'lucide-react-native';
import { View, StyleSheet, Platform, type ColorValue } from 'react-native';
import { useMemo } from 'react';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSession } from '@/hooks/useSession';

export default function TabLayout() {
  const { session, loading } = useSession();
  const tabBarStyle = useMemo(() => ({
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    height: Platform.OS === 'ios' ? 65 : 60,
    paddingBottom: Platform.OS === 'ios' ? 15 : 8,
    paddingTop: 6,
    position: 'absolute' as const,
    bottom: Platform.OS === 'ios' ? 20 : 15,
    left: '5%' as const,
    right: '5%' as const,
    borderRadius: 30,
    elevation: 0,
  }), []);

  // Garde d'authentification : toutes les données de l'application sont liées au compte.
  if (loading) return null;
  if (!session) return <Redirect href="/auth" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: 'rgba(255,255,255,0.6)',
        tabBarStyle,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: 'Ibrand',
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarIconStyle: {
          marginBottom: -4,
        },
        tabBarShowLabel: true,
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarBackground: () => (
          <View style={styles.tabBarBackground}>
            <View style={styles.tabBarGlass} />
          </View>
        ),
        headerShown: false,
        headerTitleStyle: {
          fontFamily: 'Ibrand',
          fontSize: 28,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ color, focused }) => (
            <Home size={20} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
          tabBarLabel: ({ focused, color }) => (
            <AnimatedLabel focused={focused} color={color} label="Accueil" />
          ),
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'Exercices',
          tabBarIcon: ({ color, focused }) => (
            <Dumbbell size={20} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
          tabBarLabel: ({ focused, color }) => (
            <AnimatedLabel focused={focused} color={color} label="Exercices" />
          ),
        }}
      />
      <Tabs.Screen
        name="power-index"
        options={{
          title: 'MPI',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.mpiIconContainer}>
              <View style={[styles.mpiCircle, focused && styles.mpiCircleFocused]}>
                <Zap size={28} color="#fff" strokeWidth={2.5} fill={focused ? "#FFD700" : "transparent"} />
              </View>
            </View>
          ),
          tabBarLabel: ({ focused, color }) => (
            <AnimatedLabel focused={focused} color={color} label="MPI" />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Historique',
          tabBarIcon: ({ color, focused }) => (
            <History size={20} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
          tabBarLabel: ({ focused, color }) => (
            <AnimatedLabel focused={focused} color={color} label="Stats" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => (
            <User size={20} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
          tabBarLabel: ({ focused, color }) => (
            <AnimatedLabel focused={focused} color={color} label="Profil" />
          ),
        }}
      />

    </Tabs>
  );
}

function AnimatedLabel({ focused, color, label }: { focused: boolean; color: ColorValue; label: string }) {
  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: withSpring(focused ? 1 : 0, {
        damping: 15,
        stiffness: 150,
      }),
      transform: [
        {
          scale: withSpring(focused ? 1 : 0.8, {
            damping: 15,
            stiffness: 150,
          }),
        },
      ],
    };
  });

  return (
    <Animated.Text
      style={[
        {
          fontSize: 11,
          fontFamily: 'Ibrand',
          fontWeight: '600',
          color,
          marginTop: 4,
        },
        animatedStyle,
      ]}
    >
      {label}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBarBackground: {
    flex: 1,
    borderRadius: 30,
    overflow: 'hidden',
    backgroundColor: 'rgba(25, 45, 25, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tabBarGlass: {
    flex: 1,
    backgroundColor: 'rgba(100, 133, 100, 0.2)',
  },
  mpiIconContainer: {
    marginTop: -30,
    marginBottom: 8,
  },
  mpiCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  mpiCircleFocused: {
    backgroundColor: '#FFD700',
    borderColor: '#FFF5CC',
    shadowColor: '#FFD700',
    shadowOpacity: 0.5,
  },
});