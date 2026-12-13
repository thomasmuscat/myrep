import { supabase, Database } from './SupabaseClient';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export const createProfile = async (profileData: ProfileInsert): Promise<Profile> => {
  const { data, error } = await supabase
    .from('profiles')
    .insert(profileData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getProfile = async (userId: string): Promise<Profile | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const updateProfile = async (userId: string, updates: ProfileUpdate): Promise<Profile> => {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteProfile = async (userId: string): Promise<void> => {
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', userId);

  if (error) throw error;
};

export interface UserProfile {
  fullName?: string;
  age?: number;
  weight?: number;
  height?: number;
  fitnessLevel?: 'beginner' | 'intermediate' | 'advanced';
  goals?: string[];
}

export const updateUserProfile = async (userId: string, profile: UserProfile): Promise<Profile> => {
  const updates: ProfileUpdate = {
    full_name: profile.fullName,
    age: profile.age,
    weight: profile.weight,
    height: profile.height,
    fitness_level: profile.fitnessLevel,
    goals: profile.goals,
  };

  return updateProfile(userId, updates);
};

export interface UserProfileLegacy {
  uid?: string;
  name?: string;
  email?: string;
  age?: number;
  weight?: number;
  height?: number;
  level?: string;
  goal?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Profil de l'utilisateur connecté.
 * Source de vérité : table `profiles` (créée à l'inscription). L'ancienne version lisait
 * et écrivait une table `users` absente du schéma : les modifications du profil étaient
 * perdues et l'écran Profil continuait d'afficher les anciennes valeurs.
 */
export const getCurrentUserProfile = async (): Promise<UserProfileLegacy | null> => {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return {
      uid: user.id,
      name: (user.user_metadata?.full_name as string | undefined) ?? user.email?.split('@')[0] ?? '',
      email: user.email ?? '',
    };
  }

  return {
    uid: data.id,
    name: data.full_name ?? '',
    email: data.email,
    age: data.age ?? undefined,
    weight: data.weight != null ? Number(data.weight) : undefined,
    height: data.height != null ? Number(data.height) : undefined,
    level: data.fitness_level ?? undefined,
    goal: data.goals?.[0] ?? undefined,
    createdAt: data.created_at ? new Date(data.created_at) : undefined,
    updatedAt: data.updated_at ? new Date(data.updated_at) : undefined,
  };
};

export const updateCurrentUserProfile = async (profileData: UserProfileLegacy): Promise<void> => {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error('Aucun utilisateur connecté');

  const updates: ProfileInsert = { id: user.id, email: user.email ?? '' };
  if (profileData.name !== undefined) updates.full_name = profileData.name;
  if (profileData.age !== undefined) updates.age = profileData.age;
  if (profileData.weight !== undefined) updates.weight = profileData.weight;
  if (profileData.height !== undefined) updates.height = profileData.height;
  if (profileData.level !== undefined) updates.fitness_level = profileData.level;
  if (profileData.goal !== undefined) updates.goals = [profileData.goal];

  const { error } = await supabase.from('profiles').upsert(updates, { onConflict: 'id' });
  if (error) throw new Error(`Erreur lors de la mise à jour du profil : ${error.message}`);
};
