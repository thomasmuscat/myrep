import { Stack } from 'expo-router';
import AuthGate from '@/components/AuthGate';

export default function ProfileLayout() {
  return (
    <AuthGate>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="edit" />
        <Stack.Screen name="change-email" />
        <Stack.Screen name="change-password" />
      </Stack>
    </AuthGate>
  );
}
