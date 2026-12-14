declare global {
  namespace NodeJS {
    interface ProcessEnv {
      /** URL du projet Supabase (publique). */
      EXPO_PUBLIC_SUPABASE_URL?: string;
      /** Clé « publishable » Supabase (sb_publishable_…), publique, protégée par les règles RLS. */
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
      /** Ancienne clé « anon » — acceptée tant que Supabase la maintient. */
      EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
    }
  }
}

export {};
