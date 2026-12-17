/**
 * Connexion (refonte, maquette « mix A + B ») : en haut le logo sur fond vert foncé, dans des
 * anneaux qui prolongent le démarrage animé ; en bas une feuille claire avec le formulaire, le
 * bouton « Se connecter » et « Créer mon profil ». Remplace l'ancien accueil à deux boutons + le
 * formulaire séparé (la route /auth/login-form renvoie ici).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { getSession, signIn } from '../../components/SupabaseAuthService';
import { Field, type FieldRef, Notice, PrimaryButton, SecondaryButton, authStyles } from '../../components/auth/AuthKit';
import { colors, fonts } from '../../constants/theme';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const passwordRef = useRef<FieldRef>(null);

  useEffect(() => {
    getSession()
      .then((session) => session && router.replace('/(tabs)'))
      .catch((e) => console.error('Error checking auth state:', e));
  }, []);

  const handleLogin = useCallback(async () => {
    if (!email || !password) {
      setError('Renseigne ton email et ton mot de passe.');
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (e: any) {
      if (e.message?.includes('Invalid login credentials')) setError('Email ou mot de passe incorrect.');
      else if (e.message?.includes('Email not confirmed')) setError('Confirme ton email avant de te connecter (lien reçu par e-mail).');
      else setError(e.message || 'Une erreur est survenue lors de la connexion.');
    } finally {
      setIsLoading(false);
    }
  }, [email, password]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
          <SafeAreaView edges={['top']} style={styles.hero}>
            <Svg width="100%" height="100%" viewBox="0 0 390 320" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill} aria-hidden>
              <Circle cx={195} cy={170} r={118} fill="none" stroke="rgba(198,219,198,0.26)" strokeWidth={2} />
              <Circle cx={195} cy={170} r={166} fill="none" stroke="rgba(198,219,198,0.16)" strokeWidth={2} />
              <Circle cx={195} cy={170} r={216} fill="none" stroke="rgba(198,219,198,0.09)" strokeWidth={2} />
              <Circle cx={195} cy={170} r={266} fill="none" stroke="rgba(198,219,198,0.05)" strokeWidth={2} />
              <Path d="M77 170a118 118 0 0 1 118-118" fill="none" stroke={colors.sage[0]} strokeWidth={3} strokeLinecap="round" />
            </Svg>
            <View style={styles.brand} accessible accessibilityLabel="MyRep. Chaque rep compte.">
              <Text style={styles.logo}>MyRep<Text style={{ color: colors.sage[0] }}>.</Text></Text>
              <Text style={styles.tagline}>Chaque rep compte.</Text>
            </View>
          </SafeAreaView>

          <View style={styles.sheet}>
            <Text style={authStyles.title}>Bon retour</Text>
            {error && <Notice>{error}</Notice>}
            <Field
              label="Email"
              placeholder="toi@exemple.fr"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Field
              ref={passwordRef}
              label="Mot de passe"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secret
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity style={[authStyles.link, { alignSelf: 'flex-end' }]} onPress={() => router.push('/auth/forgot-password')} accessibilityRole="link">
              <Text style={authStyles.linkText}>Mot de passe oublié ?</Text>
            </TouchableOpacity>

            <View style={styles.actions}>
              <PrimaryButton label="Se connecter" onPress={handleLogin} loading={isLoading} />
              <SecondaryButton label="Créer mon profil" onPress={() => router.push('/auth/register')} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primaryDeep },
  hero: { minHeight: 300, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brand: { alignItems: 'center', gap: 10, paddingTop: 30, paddingBottom: 40 },
  logo: { fontFamily: fonts.title, fontSize: 56, lineHeight: 64, letterSpacing: -1, color: '#FFFFFF' },
  tagline: { fontFamily: fonts.semibold, fontSize: 15, color: '#C6DBC6' },
  sheet: { flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36, gap: 14 },
  actions: { marginTop: 'auto', gap: 12, paddingTop: 8 },
});
