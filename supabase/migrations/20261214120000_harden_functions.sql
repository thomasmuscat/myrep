/*
  # Durcissement des fonctions (recommandations du conseiller de sécurité Supabase)

  - Les fonctions de trigger SECURITY DEFINER ne doivent pas être appelables via l'API.
  - search_path fixé sur les fonctions utilitaires.
*/
REVOKE EXECUTE ON FUNCTION handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION update_user_mpi_profile() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION calculate_mpi_basic(numeric, numeric, numeric) SET search_path = public;
ALTER FUNCTION calculate_mpi_advanced(numeric, numeric, numeric, numeric, numeric) SET search_path = public;
ALTER FUNCTION update_updated_at_column() SET search_path = public;
ALTER FUNCTION calculate_performance_trend(uuid, text, integer) SET search_path = public;
