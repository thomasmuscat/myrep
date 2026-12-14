import { Stack } from 'expo-router';
import AuthGate from '@/components/AuthGate';

export default function RankingsLayout() {
  return (
    <AuthGate>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="mpi" />
      </Stack>
    </AuthGate>
  );
}
