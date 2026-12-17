/**
 * Création du profil, étape 1 sur 2 : le compte (nom, email, mot de passe).
 * Même logique qu'avant (validation, brouillon d'inscription), nouvelle présentation.
 */
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { getSession } from '../../components/SupabaseAuthService';
import { setRegistrationDraft } from '../../components/RegistrationDraft';
import { Field, type FieldRef, Notice, PrimaryButton, StepHeader, authStyles } from '../../components/auth/AuthKit';
import { colors, fonts } from '../../constants/theme';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<FieldRef>(null);
  const passRef = useRef<FieldRef>(null);
  const pass2Ref = useRef<FieldRef>(null);

  useEffect(() => {
    getSession().then((session) => session && router.replace('/(tabs)')).catch(() => {});
  }, []);

  const handleNext = () => {
    if (!name || !email || !password || !confirmPassword) {
      setError('Remplis tous les champs.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Entre une adresse email valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setError(null);
    setRegistrationDraft({ name: name.trim(), email: email.trim().toLowerCase(), password });
    router.push('/auth/register-step2');
  };

  const longEnough = password.length >= 6;
  const same = confirmPassword.length > 0 && confirmPassword === password;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <StepHeader step={1} onBack={() => (router.canGoBack() ? router.back() : router.replace('/auth'))} />
          <View>
            <Text style={[authStyles.title, { fontSize: 32 }]}>Crée ton compte</Text>
            <Text style={authStyles.subtitle}>Tes séances, tes records et ton boîtier, sauvegardés et retrouvés sur tous tes appareils.</Text>
          </View>
          {error && <Notice>{error}</Notice>}
          <Field label="Nom complet" placeholder="Prénom Nom" value={name} onChangeText={setName} autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} />
          <Field ref={emailRef} label="Email" placeholder="toi@exemple.fr" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => passRef.current?.focus()} />
          <Field ref={passRef} label="Mot de passe" placeholder="••••••••" value={password} onChangeText={setPassword} secret autoComplete="password-new" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => pass2Ref.current?.focus()} />
          <Field ref={pass2Ref} label="Confirmation" placeholder="••••••••" value={confirmPassword} onChangeText={setConfirmPassword} secret autoComplete="password-new" textContentType="newPassword" returnKeyType="go" onSubmitEditing={handleNext} />
          <View style={{ gap: 6 }}>
            <Rule ok={longEnough} text="6 caractères minimum" />
            <Rule ok={same} text="Les deux mots de passe sont identiques" />
          </View>

          {__DEV__ && (
            <TouchableOpacity
              style={styles.devFill}
              onPress={() => {
                setName('Utilisateur Test');
                setEmail('test@example.com');
                setPassword('password123');
                setConfirmPassword('password123');
              }}
              accessibilityRole="button"
            >
              <Text style={authStyles.linkText}>Remplir avec des données de test (dev)</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label="Continuer" onPress={handleNext} />
          <Text style={authStyles.small}>En créant un compte, tu acceptes les Conditions d’utilisation et la Politique de confidentialité.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Rule({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={[styles.ruleDot, ok && styles.ruleDotOk]}>{ok && <Check size={12} color="#fff" />}</View>
      <Text style={[styles.ruleText, ok && { color: colors.primaryDark }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 16 },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16, gap: 10, backgroundColor: colors.background },
  devFill: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  ruleDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#C6CCC6', alignItems: 'center', justifyContent: 'center' },
  ruleDotOk: { backgroundColor: colors.primary, borderColor: colors.primary },
  ruleText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
});
