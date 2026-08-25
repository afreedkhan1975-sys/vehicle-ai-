import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Radius, Typography } from '../theme';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  colors?: string[];
  style?: ViewStyle;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'outline';
}

export default function GradientButton({
  title,
  onPress,
  colors,
  style,
  loading = false,
  disabled = false,
  icon,
  size = 'md',
  variant = 'primary',
}: GradientButtonProps) {
  const getColors = (): [string, string] => {
    if (colors) return [colors[0], colors[1]];
    switch (variant) {
      case 'secondary': return [Colors.secondary, Colors.secondaryDark];
      case 'danger': return [Colors.danger, Colors.dangerDark];
      case 'success': return [Colors.success, Colors.successDark];
      case 'outline': return ['transparent', 'transparent'];
      default: return [Colors.primary, Colors.primaryDark];
    }
  };

  const heights = { sm: 40, md: 52, lg: 60 };
  const fontSizes = { sm: 13, md: 15, lg: 17 };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.wrapper, style]}
      activeOpacity={0.85}
    >
      <LinearGradient
        colors={disabled ? ['#334155', '#1E293B'] : getColors()}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[
          styles.gradient,
          { height: heights[size] },
          variant === 'outline' && styles.outline,
        ]}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={[styles.text, { fontSize: fontSizes[size] }]}>
            {icon && `${icon}  `}{title}
          </Text>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  gradient: {
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    flexDirection: 'row',
  },
  outline: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  text: {
    color: Colors.textPrimary,
    ...Typography.button,
    textAlign: 'center',
  },
});
