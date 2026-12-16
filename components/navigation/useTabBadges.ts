/**
 * Pastilles de la barre de navigation.
 * - Accueil (orange) : pas encore de séance aujourd'hui, alors que tu t'entraînes déjà.
 * - Profil (vert) : un trophée débloqué depuis ta dernière visite du profil.
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getWorkoutHistory } from '../WorkoutStorage';
import { computeTrophies } from '../TrophySystem';
import { badgesFor, type TabBadges } from './badges';

const SEEN_KEY = 'myrep.trophiesSeenAt';
const REFRESH_MS = 60_000;

export function useTabBadges(focusedRoute: string | undefined): TabBadges {
  const [data, setData] = useState<{ history: { date: string }[]; latest: string | null; seen: string | null } | null>(null);
  const [checkedAt, setCheckedAt] = useState(0);
  const [seenLocal, setSeenLocal] = useState<string | null>(null);

  useEffect(() => {
    if (focusedRoute === 'profile') {
      const at = new Date().toISOString();
      AsyncStorage.setItem(SEEN_KEY, at).catch(() => {}).finally(() => setSeenLocal(at));
    }
    if (Date.now() - checkedAt < REFRESH_MS) return;
    let cancelled = false;
    (async () => {
      try {
        const [history, seen] = await Promise.all([getWorkoutHistory(), AsyncStorage.getItem(SEEN_KEY)]);
        const latest = computeTrophies(history)
          .map((t) => t.unlockedAt)
          .filter((d): d is string => !!d)
          .sort()
          .pop() ?? null;
        if (!cancelled) {
          setData({ history, latest, seen });
          setCheckedAt(Date.now());
        }
      } catch {
        // Pas de pastille si l'historique n'est pas disponible (hors connexion…).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [focusedRoute, checkedAt]);

  if (!data) return {};
  const seen = [data.seen, seenLocal].filter((d): d is string => !!d).sort().pop() ?? null;
  const badges = badgesFor(data.history, data.latest, seen);
  // Sur l'onglet Profil, le nouveau trophée est vu : plus de pastille.
  return focusedRoute === 'profile' ? { ...badges, profile: undefined } : badges;
}
