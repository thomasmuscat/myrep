import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { supabase } from './SupabaseClient';
import { Session, User } from '@supabase/supabase-js';

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
}

/**
 * Crée le compte. Les informations de profil sont transmises en métadonnées :
 * le trigger SQL `handle_new_user` crée la ligne `profiles` côté serveur, ce qui
 * fonctionne même lorsque la confirmation d'e-mail est activée (pas de session).
 * Renvoie `{ user, session }` (session = null si l'e-mail doit être confirmé).
 */
export const signUp = async (email: string, password: string, metadata?: Record<string, unknown>) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: metadata ? { data: metadata } : undefined,
  });

  if (error) throw error;
  return data;
};

export const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
};

export const resetPassword = async (email: string) => {
  // Lien de l'e-mail : ouvre l'écran app/auth/reset-password (app native, ou la même page sur le web).
  const redirectTo = Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/auth/reset-password`
    : Linking.createURL('/auth/reset-password');
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  if (error) throw error;
};

export const updatePassword = async (newPassword: string) => {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;
};

export const updateEmail = async (newEmail: string) => {
  const { error } = await supabase.auth.updateUser({
    email: newEmail,
  });

  if (error) throw error;
};

export const getCurrentUser = async () => {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error) throw error;
  return user;
};

export const getSession = async () => {
  const { data: { session }, error } = await supabase.auth.getSession();

  if (error) throw error;
  return session;
};

export const onAuthStateChange = (callback: (session: Session | null) => void) => {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });

  return subscription;
};
