import { Stack } from 'expo-router';
import AuthGate from '@/components/AuthGate';

export default function WorkoutLayout() {
  return (
    <AuthGate>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="[id]" />
        <Stack.Screen name="ai-coach" />
        <Stack.Screen name="connect-device" />
        <Stack.Screen name="create-technique" />
        <Stack.Screen name="create" />
      </Stack>
    </AuthGate>
  );
}