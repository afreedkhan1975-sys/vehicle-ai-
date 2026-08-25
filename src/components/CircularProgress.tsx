import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Colors, Typography } from '../theme';

interface CircularProgressProps {
  size?: number;
  strokeWidth?: number;
  value: number; // 0-100
  color?: string;
  bgColor?: string;
  label?: string;
  sublabel?: string;
  showValue?: boolean;
  fontSize?: number;
}

export default function CircularProgress({
  size = 120,
  strokeWidth = 10,
  value,
  color = Colors.primary,
  bgColor = Colors.cardLight,
  label,
  sublabel,
  showValue = true,
  fontSize = 28,
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (value / 100) * circumference;

  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: value,
      duration: 1200,
      useNativeDriver: false,
    }).start();
  }, [value]);

  const getColor = () => {
    if (value >= 85) return Colors.success;
    if (value >= 65) return Colors.primary;
    return Colors.danger;
  };

  const dynamicColor = color === Colors.primary ? getColor() : color;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={dynamicColor} />
            <Stop offset="100%" stopColor={dynamicColor + 'AA'} />
          </LinearGradient>
        </Defs>
        {/* Background circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={bgColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#progressGrad)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.textContainer}>
        {showValue && (
          <Text style={[styles.value, { color: dynamicColor, fontSize }]}>
            {Math.round(value)}
            <Text style={[styles.percent, { fontSize: fontSize * 0.5 }]}>%</Text>
          </Text>
        )}
        {label && <Text style={styles.label}>{label}</Text>}
        {sublabel && <Text style={styles.sublabel}>{sublabel}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontWeight: '800',
    textAlign: 'center',
  },
  percent: {
    fontWeight: '600',
  },
  label: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  sublabel: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
