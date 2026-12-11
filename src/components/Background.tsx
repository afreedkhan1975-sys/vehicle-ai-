import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors } from '../theme';

export default function Background({ children }: any) {
  return (
    <View style={styles.container}>
      <View pointerEvents="none" style={styles.glow1} />
      <View pointerEvents="none" style={styles.glow2} />
      <View pointerEvents="none" style={styles.glow3} />
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    position: 'relative',
    overflow: 'hidden',
  },
  glow1: {
    position: 'absolute',
    width: 460,
    height: 460,
    borderRadius: 230,
    backgroundColor: 'rgba(14, 165, 233, 0.11)',
    top: -160,
    right: -130,
  },
  glow2: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(99, 102, 241, 0.09)',
    bottom: -120,
    left: -120,
  },
  glow3: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    top: '38%',
    left: '22%',
  },
  content: {
    flex: 1,
  },
});
