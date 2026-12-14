/**
 * Projet Supabase de MyRep (région Paris).
 *
 * Ces deux valeurs sont PUBLIQUES par conception : elles sont incluses dans toute
 * application mobile qui utilise Supabase, et les données restent protégées par les
 * règles de sécurité (RLS) de la base. Elles évitent d'avoir à créer un fichier .env.
 * Un fichier .env reste possible pour pointer vers un autre projet (voir .env.example).
 *
 * Ne JAMAIS mettre ici une clé secrète (sb_secret_…, service_role, clé Anthropic / Claude).
 */
export const SUPABASE_URL = 'https://oedadixxsqpaumtocplw.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_hVkaCtg2d2V379rC_OT6JQ_2xt7KPJu';
