/**
 * Création du profil, étape 2 sur 2 : âge, poids, taille, niveau et objectif principal.
 * Même logique d'inscription qu'avant (validation, signUp, profil de secours, e-mail de
 * confirmation), nouvelle présentation.
 */
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { signUp } from '../../components/SupabaseAuthService';
import { supabase } from '../../components/SupabaseClient';
import { getRegistrationDraft, clearRegistrationDraft } from '../../components/RegistrationDraft';
import { Field, Notice, PrimaryButton, StepHeader, authStyles } from '../../components/auth/AuthKit';
import { colors, fonts } from '../../constants/theme';

const levelOptions = [
  { value: 'debutant', label: 'Débutant', hint: 'Moins d’un an de musculation régulière.' },
  { value: 'intermediaire', label: 'Intermédiaire', hint: '1 à 3 ans de pratique, tu connais les mouvements de base.' },
  { value: 'confirme', label: 'Confirmé', hint: 'Plus de 3 ans, tu suis déjà des programmes structurés.' },
];

const goalOptions = [
  { value: 'force', label: 'Force', desc: 'Soulever plus lourd' },
  { value: 'masse', label: 'Prise de masse', desc: 'Gagner du muscle' },
  { value: 'tonicite', label: 'Tonicité', desc: 'Se raffermir' },
  { value: 'endurance', label: 'Endurance', desc: 'Tenir plus longtemps' },
  { value: 'explosivite', label: 'Explosivité', desc: 'Être plus rapide' },
  { value: 'perte', label: 'Perte de poids', desc: 'Affiner la silhouette' },
];

export default function RegisterStep2() {
  const draft = getRegistrationDraft();

  const [age, setAge] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [level, setLevel] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    // Vérifier que toutes les informations sont remplies
    if (!age || !weight || !height || !level || !goal) {
      setError('Veuillez remplir tous les champs');
      return;
    }
    
    // Vérifier que les valeurs sont numériques et dans des plages raisonnables
    const ageNum = parseInt(age, 10);
    const weightNum = parseFloat(weight);
    const heightNum = parseInt(height, 10);
    
    if (isNaN(ageNum) || ageNum < 16 || ageNum > 100) {
      setError('Veuillez entrer un âge valide (entre 16 et 100 ans)');
      return;
    }
    
    if (isNaN(weightNum) || weightNum < 30 || weightNum > 250) {
      setError('Veuillez entrer un poids valide (entre 30 et 250 kg)');
      return;
    }
    
    if (isNaN(heightNum) || heightNum < 100 || heightNum > 250) {
      setError('Veuillez entrer une taille valide (entre 100 et 250 cm)');
      return;
    }
    
    if (!draft) {
      // Brouillon perdu (rechargement de page, retour arrière…) : on renvoie à l'étape 1.
      setError('Votre session d\'inscription a expiré. Merci de recommencer.');
      router.replace('/auth/register');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const profileData = {
        full_name: draft.name,
        age: ageNum,
        weight: weightNum,
        height: heightNum,
        fitness_level: level,
        goals: [goal],
      };

      // `signUp` renvoie directement `{ user, session }` (l'ancien code lisait `data.user`,
      // ce qui provoquait une erreur systématique après la création du compte).
      const { user, session } = await signUp(draft.email, draft.password, profileData);

      if (!user) {
        throw new Error('Erreur lors de la création du compte');
      }

      if (session) {
        // Filet de sécurité si le trigger `handle_new_user` n'est pas encore déployé.
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({ id: user.id, email: draft.email, ...profileData }, { onConflict: 'id' });
        if (profileError) console.warn('Profil non enregistré côté client :', profileError.message);

        clearRegistrationDraft();
        router.replace('/(tabs)');
      } else {
        // Confirmation d'e-mail activée dans Supabase : pas de session tant que l'e-mail n'est pas validé.
        clearRegistrationDraft();
        setInfo(`Un e-mail de confirmation a été envoyé à ${draft.email}. Validez-le puis connectez-vous.`);
      }
    } catch (error: any) {
      console.error('Erreur lors de l\'inscription:', error);
      setError(error.message || 'Une erreur est survenue lors de l\'inscription');
    } finally {
      setIsLoading(false);
    }
  };

  const levelHint = levelOptions.find((l) => l.value === level)?.hint ?? 'Choisis ton niveau : il règle les charges proposées au départ.';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <StepHeader step={2} onBack={() => (router.canGoBack() ? router.back() : router.replace('/auth/register'))} />
          <View>
            <Text style={[authStyles.title, { fontSize: 32 }]}>Ton profil</Text>
            <Text style={authStyles.subtitle}>Ces infos servent à proposer tes charges, situer ton MPI et adapter le coach. Modifiables à tout moment.</Text>
          </View>
          {error && <Notice>{error}</Notice>}
          {info && <Notice tone="info" onPress={() => router.replace('/auth')}>{info}{'\n'}Aller à la connexion</Notice>}

          <View style={styles.bodyRow}>
            <View style={{ flex: 1 }}><Field label="Âge" unit="ans" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} placeholder="28" /></View>
            <View style={{ flex: 1 }}><Field label="Poids" unit="kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" maxLength={5} placeholder="78" /></View>
            <View style={{ flex: 1 }}><Field label="Taille" unit="cm" value={height} onChangeText={setHeight} keyboardType="number-pad" maxLength={3} placeholder="180" /></View>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.label}>NIVEAU</Text>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {levelOptions.map((o) => {
                const on = level === o.value;
                return (
                  <TouchableOpacity key={o.value} style={[styles.segmentItem, on && styles.segmentOn]} onPress={() => setLevel(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Text style={[styles.segmentText, on && { color: colors.primaryDeep }]}>{o.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.hint}>{levelHint}</Text>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.label}>OBJECTIF PRINCIPAL</Text>
            <View style={styles.goalGrid} accessibilityRole="radiogroup">
              {goalOptions.map((o) => {
                const on = goal === o.value;
                return (
                  <TouchableOpacity key={o.value} style={[styles.goal, on && styles.goalOn]} onPress={() => setGoal(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Text style={[styles.goalLabel, on && { color: '#fff' }]}>{o.label}</Text>
                    <Text style={[styles.goalDesc, on && { color: '#C6DBC6' }]}>{o.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label="Créer mon compte" onPress={handleRegister} loading={isLoading} />
          <Text style={authStyles.small}>Tu pourras connecter ton boîtier MyRep juste après.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 18 },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16, gap: 10, backgroundColor: colors.background },
  bodyRow: { flexDirection: 'row', gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.primaryDark },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#E8ECE8' },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentOn: { backgroundColor: colors.surface },
  segmentText: { fontFamily: fonts.bold, fontSize: 13, color: '#4B5563' },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goal: { width: '48.5%', minHeight: 58, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', gap: 2 },
  goalOn: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  goalLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  goalDesc: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
});
