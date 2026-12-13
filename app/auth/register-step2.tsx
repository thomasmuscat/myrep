import { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Weight, Ruler, Calendar, Target, Check } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { signUp } from '../../components/SupabaseAuthService';
import { createProfile } from '../../components/SupabaseProfileService';

export default function RegisterStep2() {
  const params = useLocalSearchParams();
  const { name, email, password } = params;
  
  const [age, setAge] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [level, setLevel] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Options pour le niveau
  const levelOptions = [
    { value: 'debutant', label: 'Débutant' },
    { value: 'intermediaire', label: 'Intermédiaire' },
    { value: 'confirme', label: 'Confirmé' }
  ];

  // Options pour l'objectif
  const goalOptions = [
    { value: 'force', label: 'Force' },
    { value: 'masse', label: 'Prise de masse' },
    { value: 'tonicite', label: 'Tonicité' },
    { value: 'endurance', label: 'Endurance' },
    { value: 'explosivite', label: 'Explosivité' },
    { value: 'perte', label: 'Perte de poids' }
  ];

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
    
    try {
      setIsLoading(true);
      setError(null);

      const { data: authData, error: authError } = await signUp(email as string, password as string);

      if (authError || !authData.user) {
        throw authError || new Error('Erreur lors de la création du compte');
      }

      await createProfile({
        id: authData.user.id,
        email: email as string,
        full_name: name as string,
        age: ageNum,
        weight: weightNum,
        height: heightNum,
        fitness_level: level,
        goals: [goal],
      });

      const { supabase } = await import('../../components/SupabaseClient');
      await supabase.from('users').insert([{
        id: authData.user.id,
        name: name as string,
        email: email as string,
        age: ageNum,
        weight: weightNum,
        height: heightNum,
        level: level,
        goal: goal,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }]);

      router.replace('/(tabs)/');
    } catch (error: any) {
      console.error('Erreur lors de l\'inscription:', error);
      setError(error.message || 'Une erreur est survenue lors de l\'inscription');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>Compléter votre profil</Text>
          <Text style={styles.headerSubtitle}>Étape 2/2 : Informations physiques et objectifs</Text>
        </View>

        <View style={styles.formContainer}>
          {error && <Text style={styles.errorText}>{error}</Text>}
          
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <Text style={styles.sectionTitle}>
              <Calendar size={18} color="#648564" style={styles.sectionIcon} /> Âge
            </Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Entrez votre âge (ans)"
                placeholderTextColor="#AAAAAA"
                value={age}
                onChangeText={setAge}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(200).springify()}>
            <Text style={styles.sectionTitle}>
              <Weight size={18} color="#648564" style={styles.sectionIcon} /> Poids
            </Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Entrez votre poids (kg)"
                placeholderTextColor="#AAAAAA"
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
                maxLength={5}
              />
            </View>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(300).springify()}>
            <Text style={styles.sectionTitle}>
              <Ruler size={18} color="#648564" style={styles.sectionIcon} /> Taille
            </Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Entrez votre taille (cm)"
                placeholderTextColor="#AAAAAA"
                value={height}
                onChangeText={setHeight}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(400).springify()}>
            <Text style={styles.sectionTitle}>
              <Target size={18} color="#648564" style={styles.sectionIcon} /> Niveau
            </Text>
            <View style={styles.optionsContainer}>
              {levelOptions.map((option, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.optionButton,
                    level === option.value && styles.optionButtonSelected
                  ]}
                  onPress={() => setLevel(option.value)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      level === option.value && styles.optionTextSelected
                    ]}
                  >
                    {option.label}
                  </Text>
                  {level === option.value && (
                    <View style={styles.checkIconContainer}>
                      <Check size={16} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(500).springify()}>
            <Text style={styles.sectionTitle}>
              <Target size={18} color="#648564" style={styles.sectionIcon} /> Objectif
            </Text>
            <View style={styles.optionsContainer}>
              {goalOptions.map((option, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.optionButton,
                    goal === option.value && styles.optionButtonSelected
                  ]}
                  onPress={() => setGoal(option.value)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      goal === option.value && styles.optionTextSelected
                    ]}
                  >
                    {option.label}
                  </Text>
                  {goal === option.value && (
                    <View style={styles.checkIconContainer}>
                      <Check size={16} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(600).springify()}>
            <TouchableOpacity 
              onPress={handleRegister} 
              style={styles.registerButton}
              disabled={isLoading}
            >
              <Text style={styles.registerButtonText}>
                {isLoading ? 'Création du compte...' : 'Créer mon compte'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 20,
  },
  backButton: {
    marginTop: 40,
    marginBottom: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContainer: {
    marginBottom: 30,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    fontFamily: 'Inter-Bold',
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#666',
    fontFamily: 'Inter-Regular',
  },
  formContainer: {
    width: '100%',
  },
  errorText: {
    color: '#ff3b30',
    marginBottom: 10,
    textAlign: 'center',
    fontFamily: 'Inter-Regular',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    marginTop: 20,
    fontFamily: 'Inter-SemiBold',
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIcon: {
    marginRight: 8,
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  input: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'Inter-Regular',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  optionButton: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    width: '48%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionButtonSelected: {
    backgroundColor: '#648564',
  },
  optionText: {
    fontSize: 14,
    color: '#333',
    fontFamily: 'Inter-Medium',
  },
  optionTextSelected: {
    color: '#fff',
  },
  checkIconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerButton: {
    backgroundColor: '#648564',
    borderRadius: 10,
    height: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
    marginBottom: 20,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});