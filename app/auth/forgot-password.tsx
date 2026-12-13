import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Mail, ArrowLeft } from 'lucide-react-native';
import { resetPassword } from '../../components/SupabaseAuthService';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleResetPassword = async () => {
    // Validate email
    if (!email) {
      setMessage({ text: 'Veuillez entrer votre adresse email', type: 'error' });
      return;
    }
    
    try {
      setIsLoading(true);

      await resetPassword(email);

      setMessage({
        text: 'Les instructions de réinitialisation du mot de passe ont été envoyées à votre email',
        type: 'success'
      });
    } catch (error: any) {
      console.error('Erreur de réinitialisation du mot de passe:', error);

      if (error.message?.includes('Invalid')) {
        setMessage({ text: 'Adresse email invalide', type: 'error' });
      } else {
        setMessage({ text: error.message || 'Une erreur est survenue', type: 'error' });
      }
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
          <Text style={styles.headerTitle}>Réinitialiser le mot de passe</Text>
          <Text style={styles.headerSubtitle}>Entrez votre email pour recevoir les instructions de réinitialisation</Text>
        </View>

        <View style={styles.formContainer}>
          {message && (
            <Text 
              style={[
                styles.messageText, 
                message.type === 'success' ? styles.successText : styles.errorText
              ]}
            >
              {message.text}
            </Text>
          )}
          
          <View style={styles.inputContainer}>
            <Mail size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#AAAAAA"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity 
            onPress={handleResetPassword} 
            style={styles.resetButton}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.resetButtonText}>Envoyer le lien de réinitialisation</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.backToLoginButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backToLoginText}>Retour à la connexion</Text>
          </TouchableOpacity>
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
  messageText: {
    marginBottom: 15,
    textAlign: 'center',
    padding: 10,
    borderRadius: 5,
    fontFamily: 'Inter-Regular',
  },
  successText: {
    backgroundColor: '#e7f9f0',
    color: '#34c759',
  },
  errorText: {
    backgroundColor: '#ffeeee',
    color: '#ff3b30',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 15,
    paddingHorizontal: 15,
    height: 55,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    color: '#333',
  },
  resetButton: {
    backgroundColor: '#648564',
    borderRadius: 10,
    height: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#648564',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  backToLoginButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  backToLoginText: {
    color: '#648564',
    fontSize: 16,
    fontFamily: 'Inter-Medium',
  },
});