/**
 * Réglages de séance, gardés sur le téléphone (Profil › Pendant la série).
 * - Affichage par défaut pendant la série : courbe, jauge ou mode distance
 *   (même clé que le sélecteur de l'écran de séance, qui retient le dernier choix) ;
 * - Vibration à chaque rep : courte pour une rep complète, double pour une demi-rep.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type LiveViewPref = 'curve' | 'gauge' | 'distance';

export const LIVE_VIEW_KEY = 'myrep.liveView.v1';
const VIBRATE_KEY = 'myrep.vibratePerRep.v1';

export async function getLiveViewPref(): Promise<LiveViewPref> {
  const v = await AsyncStorage.getItem(LIVE_VIEW_KEY).catch(() => null);
  return v === 'gauge' || v === 'distance' ? v : 'curve';
}

export const setLiveViewPref = (v: LiveViewPref) => AsyncStorage.setItem(LIVE_VIEW_KEY, v).catch(() => {});

export async function getVibratePref(): Promise<boolean> {
  const v = await AsyncStorage.getItem(VIBRATE_KEY).catch(() => null);
  return v !== 'off';
}

export const setVibratePref = (on: boolean) => AsyncStorage.setItem(VIBRATE_KEY, on ? 'on' : 'off').catch(() => {});
