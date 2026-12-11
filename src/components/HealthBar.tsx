import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, Radius, Typography } from '../theme';

interface HealthBarProps {
  label?: string;
  value: number;
  color?: string;
  showValue?: boolean;
  height?: number;
}

export default function HealthBar({ label, value, color, showValue = true, height = 6 }: HealthBarProps) {
  const safeValue = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: safeValue,
      duration: 800,
      delay: 200,
      useNativeDriver: false,
    }).start();
  }, [safeValue]);

  const getColor = () => {
    if (color) return color;
    if (safeValue >= 85) return Colors.success;
    if (safeValue >= 65) return Colors.primary;
    return Colors.danger;
  };

  const barColor = getColor();

  return (
    <View style={styles.container}>
      {(label || (showValue && label)) ? (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : null}
          {showValue && <Text style={[styles.value, { color: barColor }]}>{Math.round(safeValue)}%</Text>}
        </View>
      ) : null}
      <View style={[styles.track, { height }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              height,
              backgroundColor: barColor,
              width: widthAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  value: {
    ...Typography.captionBold,
  },
  track: {
    backgroundColor: Colors.cardLight,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: Radius.full,
  },
});
