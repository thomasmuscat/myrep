/**
 * Nouveau mot de passe, ouvert depuis le lien de l'e-mail « Mot de passe oublié ».
 * Le lien contient les jetons de récupération Supabase dans le fragment d'URL :
 * #access_token=…&refresh_token=…&type=recovery
 * (L'ancien lien pointait vers une route inexistante : la réinitialisation n'aboutissait jamais.)
 */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { supabase } from '@/components/SupabaseClient';
import { colors, fonts, radius, spacing } from '@/constants/theme';

const readTokens = (url: string | null) => {
  if (!url) return null;
  const fragment = url.includes('#') ? url.split('#')[1] : url.split('?')[1] ?? '';
  const params = new URLSearchParams(fragment);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  return access_token && refresh_token ? { access_token, refresh_token } : null;
};

export default function ResetPasswordScreen() {
  const url = Linking.useURL();
  const currentUrl = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : url;
  const tokens = useMemo(() => readTokens(currentUrl), [currentUrl]);
  const [sessionError, setSessionError] = useState(false);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  // Sur mobile, l'URL arrive après le premier rendu (null) : on n'affiche l'erreur qu'une fois l'URL connue.
  const urlKnown = Platform.OS === 'web' || url !== null;
  const linkError = (urlKnown && !tokens) || sessionError
    ? 'Lien invalide ou expiré. Refaites une demande de réinitialisation.'
    : null;

  useEffect(() => {
    if (!tokens) return;
    supabase.auth.setSession(tokens).then(({ error: e }) => {
      if (e) setSessionError(true);
      else setReady(true);
    });
  }, [tokens]);

  const submit = async () => {
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (password !== confirm) return setError('Les mots de passe ne correspondent pas.');
    setSaving(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) return setError(updateError.message);
    setDone(true);
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>Nouveau mot de passe</Text>

      {linkError ? (
        <>
          <Text style={styles.error}>{linkError}</Text>
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/auth/forgot-password')}>
            <Text style={styles.buttonText}>Recevoir un nouveau lien</Text>
          </TouchableOpacity>
        </>
      ) : done ? (
        <>
          <Text style={styles.subtitle}>Votre mot de passe a été modifié.</Text>
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.buttonText}>Continuer</Text>
          </TouchableOpacity>
        </>
      ) : !ready ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <>
          <Text style={styles.subtitle}>Choisissez un nouveau mot de passe pour votre compte.</Text>
          {error && <Text style={styles.error}>{error}</Text>}
          {[
            { value: password, set: setPassword, placeholder: 'Nouveau mot de passe' },
            { value: confirm, set: setConfirm, placeholder: 'Confirmer le mot de passe' },
          ].map((field) => (
            <View key={field.placeholder} style={styles.inputRow}>
              <Lock size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                value={field.value}
                onChangeText={field.set}
                placeholder={field.placeholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
                textContentType="newPassword"
              />
            </View>
          ))}
          <TouchableOpacity style={styles.button} onPress={submit} disabled={saving}>
            {saving ? <ActivityIndicator color={colors.textOnPrimary} /> : <Text style={styles.buttonText}>Enregistrer</Text>}
          </TouchableOpacity>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.xxl, paddingTop: 80 },
  title: { fontFamily: fonts.title, fontSize: 32, color: colors.text, marginBottom: spacing.sm },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, color: colors.textSecondary, marginBottom: spacing.xl },
  error: { fontFamily: fonts.medium, fontSize: 14, color: colors.danger, marginBottom: spacing.lg },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  input: { flex: 1, paddingVertical: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  buttonText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.textOnPrimary },
});
