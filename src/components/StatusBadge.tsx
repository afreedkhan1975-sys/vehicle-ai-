import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography } from '../theme';

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'default';

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
}

const variantColors: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  success: { bg: Colors.success + '22', text: Colors.success, border: Colors.success + '44' },
  danger:  { bg: Colors.danger  + '22', text: Colors.danger,  border: Colors.danger  + '44' },
  warning: { bg: Colors.warning + '22', text: Colors.warning, border: Colors.warning + '44' },
  info:    { bg: Colors.secondary + '22', text: Colors.secondary, border: Colors.secondary + '44' },
  default: { bg: Colors.glassBorder,    text: Colors.textSecondary, border: Colors.glassBorder },
};

export default function StatusBadge({ label, variant = 'default', size = 'md' }: StatusBadgeProps) {
  const vc = variantColors[variant];
  const isSmall = size === 'sm';
  return (
    <View style={[styles.badge, { backgroundColor: vc.bg, borderColor: vc.border }, isSmall && styles.sm]}>
      <Text style={[styles.label, { color: vc.text }, isSmall && styles.labelSm]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  sm: { paddingHorizontal: 7, paddingVertical: 2 },
  label: { ...Typography.captionBold },
  labelSm: { fontSize: 10 },
});
