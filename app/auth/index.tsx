import { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, StatusBar, ImageBackground } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Dumbbell, TrendingUp, Award, Smartphone } from 'lucide-react-native';
import { getSession } from '../../components/SupabaseAuthService';

const { width, height } = Dimensions.get('window');

export default function Login() {
  useEffect(() => {
    const checkAuthState = async () => {
      try {
        const session = await getSession();
        if (session) {
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Error checking auth state:', error);
      }
    };

    checkAuthState();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ImageBackground
        source={{ uri: 'https://i.imgur.com/LLAGAMj.jpg' }}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.75)']}
          style={styles.overlay}
        />

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>MyRep.</Text>
        </View>

        <View style={styles.mainContent}>
          <Text style={styles.title}>Transformez{'\n'}votre entraînement.</Text>

          <View style={styles.divider} />

          <View style={styles.features}>
            <View style={styles.featureItem}>
              <Dumbbell size={24} color="#fff" />
              <Text style={styles.featureText}>
                Suivi en temps réel de vos performances
              </Text>
            </View>

            <View style={styles.featureItem}>
              <TrendingUp size={24} color="#fff" />
              <Text style={styles.featureText}>
                Analyses détaillées de votre progression
              </Text>
            </View>

            <View style={styles.featureItem}>
              <Award size={24} color="#fff" />
              <Text style={styles.featureText}>
                Coaching IA personnalisé pour chaque série
              </Text>
            </View>

            <View style={styles.featureItem}>
              <Smartphone size={24} color="#fff" />
              <Text style={styles.featureText}>
                Connexion Bluetooth avec vos capteurs
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.createAccountButton}
            onPress={() => router.push('/auth/register')}
          >
            <Text style={styles.createAccountText}>Créer un compte</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => router.push('/auth/login-form')}
          >
            <Text style={styles.loginButtonText}>Se connecter</Text>
          </TouchableOpacity>

          {/* « Continuer sans compte » retiré : sans session, aucun écran ne pouvait charger ni
              enregistrer de données (séances, historique, IA). Un vrai mode invité nécessiterait
              un stockage local dédié — voir le plan d'amélioration. */}
        </View>
      </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  backgroundImage: {
    flex: 1,
    width: width,
    height: height,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: width,
    height: height,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    marginTop: 20,
  },
  logo: {
    fontSize: 48,
    fontFamily: 'Ibrand',
    color: '#fff',
    letterSpacing: -1,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  mainContent: {
    flex: 1,
    justifyContent: 'center',
    marginTop: -40,
  },
  title: {
    fontSize: 48,
    fontFamily: 'Ibrand',
    color: '#fff',
    lineHeight: 52,
    letterSpacing: -1.5,
    marginBottom: 16,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  divider: {
    width: 80,
    height: 3,
    backgroundColor: '#648564',
    marginBottom: 32,
  },
  features: {
    gap: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  featureText: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
    lineHeight: 24,
    fontWeight: '400',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  footer: {
    gap: 12,
  },
  createAccountButton: {
    backgroundColor: '#fff',
    borderRadius: 50,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  createAccountText: {
    color: '#000',
    fontSize: 17,
    fontWeight: '600',
  },
  loginButton: {
    backgroundColor: 'transparent',
    borderRadius: 50,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  guestButton: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  guestButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '400',
  },
});