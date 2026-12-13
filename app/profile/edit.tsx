import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Weight, Ruler, Calendar, Target, Check } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { getCurrentUserProfile, updateCurrentUserProfile } from '../../components/SupabaseProfileService';

export default function EditProfileScreen() {
  const [name, setName] = useState('');
  const [age, setAge] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [level, setLevel] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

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

  // Charger le profil utilisateur
  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        setIsLoadingProfile(true);
        const userProfile = await getCurrentUserProfile();
        
        if (userProfile) {
          setName(userProfile.name || '');
          setAge(userProfile.age?.toString() || '');
          setWeight(userProfile.weight?.toString() || '');
          setHeight(userProfile.height?.toString() || '');
          setLevel(userProfile.level || null);
          setGoal(userProfile.goal || null);
        }
      } catch (error) {
        console.error('Erreur lors du chargement du profil:', error);
        Alert.alert('Erreur', 'Impossible de charger votre profil');
      } finally {
        setIsLoadingProfile(false);
      }
    };
    
    loadUserProfile();
  }, []);

  const handleSaveProfile = async () => {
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
    
    if (!level) {
      setError('Veuillez sélectionner votre niveau');
      return;
    }
    
    if (!goal) {
      setError('Veuillez sélectionner votre objectif');
      return;
    }
    
    try {
      setIsLoading(true);
      setError(null);
      
      // Mettre à jour le profil utilisateur
      await updateCurrentUserProfile({
        name,
        age: ageNum,
        weight: weightNum,
        height: heightNum,
        level,
        goal
      });
      
      Alert.alert(
        'Profil mis à jour',
        'Vos informations ont été mises à jour avec succès',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error: any) {
      console.error('Erreur lors de la mise à jour du profil:', error);
      setError(error.message || 'Une erreur est survenue lors de la mise à jour du profil');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoadingProfile) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#648564" />
        <Text style={styles.loadingText}>Chargement du profil...</Text>
      </View>
    );
  }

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
          <Text style={styles.headerTitle}>Modifier votre profil</Text>
          <Text style={styles.headerSubtitle}>Mettez à jour vos informations personnelles</Text>
        </View>

        <View style={styles.formContainer}>
          {error && <Text style={styles.errorText}>{error}</Text>}
          
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <Text style={styles.sectionTitle}>Nom</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Votre nom complet"
                placeholderTextColor="#AAAAAA"
                value={name}
                onChangeText={setName}
              />
            </View>
          </Animated.View>
          
          <Animated.View entering={FadeInDown.delay(150).springify()}>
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
          
          <Animated.View entering={FadeInDown.delay(250).springify()}>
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
          
          <Animated.View entering={FadeInDown.delay(300).springify()}>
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
          
          <Animated.View entering={FadeInDown.delay(350).springify()}>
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

          <Animated.View entering={FadeInDown.delay(400).springify()}>
            <TouchableOpacity 
              onPress={handleSaveProfile} 
              style={styles.saveButton}
              disabled={isLoading}
            >
              <Text style={styles.saveButtonText}>
                {isLoading ? 'Enregistrement...' : 'Enregistrer les modifications'}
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
  saveButton: {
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
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    color: '#666',
    fontFamily: 'Inter-Regular',
  },
});