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

export const getCurrentUserProfile = async (): Promise<UserProfileLegacy | null> => {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.warn('No user is signed in');
      return null;
    }

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user profile:', error);
      throw error;
    }

    if (!data) {
      const defaultProfile: UserProfileLegacy = {
        uid: user.id,
        name: user.email?.split('@')[0] || 'User',
        email: user.email || '',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await supabase.from('users').insert([{
        id: user.id,
        name: defaultProfile.name,
        email: defaultProfile.email,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }]);

      return defaultProfile;
    }

    return {
      uid: data.id,
      name: data.name,
      email: data.email,
      age: data.age || undefined,
      weight: data.weight ? Number(data.weight) : undefined,
      height: data.height ? Number(data.height) : undefined,
      level: data.level || undefined,
      goal: data.goal || undefined,
      createdAt: data.created_at ? new Date(data.created_at) : undefined,
      updatedAt: data.updated_at ? new Date(data.updated_at) : undefined
    };
  } catch (error) {
    console.error('Error getting current user profile:', error);
    throw error;
  }
};

export const updateCurrentUserProfile = async (profileData: UserProfileLegacy): Promise<void> => {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error('No user is signed in');
    }

    const updates: any = {
      updated_at: new Date().toISOString()
    };

    if (profileData.name !== undefined) updates.name = profileData.name;
    if (profileData.age !== undefined) updates.age = profileData.age;
    if (profileData.weight !== undefined) updates.weight = profileData.weight;
    if (profileData.height !== undefined) updates.height = profileData.height;
    if (profileData.level !== undefined) updates.level = profileData.level;
    if (profileData.goal !== undefined) updates.goal = profileData.goal;

    const { error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', user.id);

    if (error) {
      throw new Error(`Error updating profile: ${error.message}`);
    }
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};
