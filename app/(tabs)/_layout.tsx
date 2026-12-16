import { Redirect, Tabs } from 'expo-router';
import { House as Home, Dumbbell, History, User } from 'lucide-react-native';
import { useSession } from '@/hooks/useSession';
import MyRepTabBar from '@/components/navigation/MyRepTabBar';
import { useTabBadges } from '@/components/navigation/useTabBadges';

export default function TabLayout() {
  const { session, loading } = useSession();

  // Garde d'authentification : toutes les données de l'application sont liées au compte.
  if (loading) return null;
  if (!session) return <Redirect href="/auth" />;

  return (
    <Tabs
      tabBar={(props) => <TabBarWithBadges {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ color, focused }) => <Home size={22} color={color} strokeWidth={focused ? 2.5 : 2} />,
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'Exercices',
          tabBarIcon: ({ color, focused }) => <Dumbbell size={22} color={color} strokeWidth={focused ? 2.5 : 2} />,
        }}
      />
      <Tabs.Screen name="power-index" options={{ title: 'MPI' }} />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color, focused }) => <History size={22} color={color} strokeWidth={focused ? 2.5 : 2} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => <User size={22} color={color} strokeWidth={focused ? 2.5 : 2} />,
        }}
      />
    </Tabs>
  );
}

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

function TabBarWithBadges(props: TabBarProps) {
  const badges = useTabBadges(props.state.routes[props.state.index]?.name);
  return <MyRepTabBar {...props} badges={badges} />;
}
