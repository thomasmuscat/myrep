declare global {
  namespace NodeJS {
    interface ProcessEnv {
      /** URL du projet Supabase (publique). */
      EXPO_PUBLIC_SUPABASE_URL: string;
      /** Clé « anon » Supabase (publique, protégée par les règles RLS). */
      EXPO_PUBLIC_SUPABASE_ANON_KEY: string;
    }
  }
}

export {};
