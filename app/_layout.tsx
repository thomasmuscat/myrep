import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { DeviceManager } from '@/components/device/DeviceManager';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useFrameworkReady();

  const [appIsReady, setAppIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Ibrand : logo et titres. Inter : textes (les écrans y faisaient déjà référence
        // sans jamais charger la police, d'où un affichage en police système / Times sur le web).
        await Font.loadAsync({
          'Ibrand': require('../assets/fonts/Ibrand-Regular.otf'),
          'Inter-Regular': require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
          'Inter-Medium': require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
          'Inter-SemiBold': require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
          'Inter-Bold': require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
        });
      } catch (e) {
        console.warn('Error loading fonts:', e);
      } finally {
        setAppIsReady(true);
        // Reconnexion silencieuse au dernier boîtier utilisé (ou au simulateur).
        DeviceManager.restore();
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    if (appIsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return null;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="workout" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="rankings" />
        <Stack.Screen name="+not-found" options={{ presentation: 'modal' }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}