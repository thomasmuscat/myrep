import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  color?: string;
}

export default function MyRepLogo({ size = 'medium', color = '#000000' }: LogoProps) {
  // Déterminer la taille du logo en fonction du paramètre
  const fontSize = size === 'small' ? 32 : size === 'medium' ? 48 : 64;
  
  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Text style={[styles.text, { fontSize, color }]}>R</Text>
        <Text style={[styles.dot, { fontSize, color: '#648564' }]}>.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontFamily: 'Ibrand',
    letterSpacing: -1,
  },
  dot: {
    fontFamily: 'Ibrand',
    letterSpacing: -1,
    marginLeft: -5, // Rapproche le point du R
  }
});