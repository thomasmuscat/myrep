import { Redirect } from 'expo-router';

export default function ConnectScreen() {
  // Rediriger vers la page des exercices
  return <Redirect href="/(tabs)/workouts" />;
}