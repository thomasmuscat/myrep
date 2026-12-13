// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  // Les Edge Functions tournent sous Deno (imports `npm:`) : elles ont leur propre outillage.
  ignorePatterns: ['/dist/*', '/supabase/functions/*', '/firmware/*'],
};
