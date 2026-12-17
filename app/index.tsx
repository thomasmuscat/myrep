import { View, StyleSheet } from 'react-native';
import AnimatedSplash from '../components/AnimatedSplash';

export default function Index() {
  return (
    <View style={styles.container}>
      <AnimatedSplash />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#648564',
  },
});