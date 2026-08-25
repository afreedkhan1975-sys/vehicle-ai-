import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Colors, Radius, Shadow } from '../theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  borderColor?: string;
}

export default function GlassCard({ children, style, padding = 16, borderColor }: GlassCardProps) {
  return (
    <View style={[styles.card, { padding, borderColor: borderColor || Colors.glassBorder }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(13, 20, 38, 0.65)',
    borderRadius: Radius.xl,
    borderWidth: 1,
    ...Shadow.small,
    overflow: 'hidden',
  },
});
