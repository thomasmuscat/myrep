import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { router } from 'expo-router';

export default function AnimatedSplash() {
  // Animations
  const logoScale = useState(() => new Animated.Value(1.2))[0];
  const myOpacity = useState(() => new Animated.Value(1))[0];
  const epOpacity = useState(() => new Animated.Value(1))[0];
  const initialDotOpacity = useState(() => new Animated.Value(1))[0];
  const rScale = useState(() => new Animated.Value(1))[0];
  const rOpacity = useState(() => new Animated.Value(1))[0];
  const containerOpacity = useState(() => new Animated.Value(1))[0];
  const backgroundScale = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    // Séquence d'animation
    Animated.sequence([
      // Attendre brièvement pour montrer le logo complet
      Animated.delay(800),

      // Faire disparaître "My" et "ep" et le point initial rapidement
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1.0,
          duration: 600,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(myOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(epOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(initialDotOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
      ]),

      // Pause très brève
      Animated.delay(150),

      // Zoom explosif du R - effet tunnel
      Animated.parallel([
        Animated.timing(rScale, {
          toValue: 20, // Zoom énorme pour effet tunnel
          duration: 600, // Animation rapide et intense
          useNativeDriver: true,
          easing: Easing.in(Easing.exp), // Accélération exponentielle
        }),
        // Le R devient blanc pour créer l'effet de "lumière au bout du tunnel"
        Animated.timing(rOpacity, {
          toValue: 0,
          duration: 400,
          delay: 200,
          useNativeDriver: true,
          easing: Easing.in(Easing.ease),
        }),
        // Zoom du background pour renforcer l'effet
        Animated.timing(backgroundScale, {
          toValue: 3,
          duration: 600,
          useNativeDriver: true,
          easing: Easing.in(Easing.exp),
        }),
      ]),

      // Fondu rapide vers la page suivante
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
    ]).start(() => {
      // Rediriger vers l'écran d'authentification
      router.replace('/auth');
    });
  // Intentionnel : valeurs animées stables / exécution au montage ou à chaque changement listé.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: containerOpacity,
          transform: [{ scale: backgroundScale }],
        }
      ]}
    >
      <View style={styles.logoContainer}>
        <Animated.View
          style={[
            styles.fullLogoContainer,
            {
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          {/* "My" qui disparaît */}
          <Animated.Text style={[styles.logoText, { opacity: myOpacity }]}>
            My
          </Animated.Text>

          {/* "R" qui zoom comme un tunnel */}
          <Animated.Text
            style={[
              styles.logoText,
              {
                opacity: rOpacity,
                transform: [{ scale: rScale }],
              }
            ]}
          >
            R
          </Animated.Text>

          {/* "ep" qui disparaît */}
          <Animated.Text style={[styles.logoText, { opacity: epOpacity }]}>
            ep
          </Animated.Text>

          {/* Point initial qui disparaît */}
          <Animated.Text style={[styles.logoText, { opacity: initialDotOpacity }]}>
            .
          </Animated.Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  logoContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    height: 120,
    width: 180,
  },
  fullLogoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  logoText: {
    fontSize: 60,
    fontFamily: 'Ibrand',
    color: '#000',
    letterSpacing: -1,
  },
});