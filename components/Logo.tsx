import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  color?: string;
}

export default function Logo({ size = 'medium', color = '#333' }: LogoProps) {
  const fontSize = size === 'small' ? 32 : size === 'medium' ? 48 : 64;
  
  return (
    <View style={styles.container}>
      <Text style={[styles.text, { fontSize, color }]}>MyRep.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: 'Ibrand',
    letterSpacing: -1,
  }
});