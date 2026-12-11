import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { Colors, Radius } from '../theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  borderColor?: string;
  glowColor?: string;
}

export default function GlassCard({
  children,
  style,
  padding = 16,
  borderColor,
  glowColor,
}: GlassCardProps) {
  return (
    <View
      style={[
        styles.card,
        {
          padding,
          borderColor: borderColor || Colors.border,
          ...(glowColor && Platform.OS === 'web'
            ? ({ boxShadow: `0 12px 32px -12px ${glowColor}` } as any)
            : {}),
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={styles.topSheen} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 20,
    elevation: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
});
