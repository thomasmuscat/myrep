import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { useSession } from '@/hooks/useSession';

/** Réservé aux utilisateurs connectés : sinon, retour à l'écran d'accueil d'authentification. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  if (loading) return null;
  if (!session) return <Redirect href="/auth" />;
  return <>{children}</>;
}
