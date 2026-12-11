import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop, Line } from 'react-native-svg';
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
  bgColor = 'rgba(148, 163, 184, 0.14)',
  label,
  sublabel,
  showValue = true,
  fontSize = 28,
}: CircularProgressProps) {
  const safeValue = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - strokeWidth - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (safeValue / 100) * circumference;

  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: safeValue,
      duration: 1200,
      useNativeDriver: false,
    }).start();
  }, [safeValue]);

  const getColor = () => {
    if (safeValue >= 85) return Colors.success;
    if (safeValue >= 65) return Colors.primaryLight;
    return Colors.danger;
  };

  const dynamicColor = color === Colors.primary ? getColor() : color;
  const center = size / 2;
  const outerRingR = size / 2 - 2;

  const ticks = Array.from({ length: 24 }, (_, idx) => {
    const angle = (idx / 24) * 2 * Math.PI - Math.PI / 2;
    const isMajor = idx % 6 === 0;
    const r1 = outerRingR;
    const r2 = outerRingR - (isMajor ? 5 : 3);
    return {
      x1: center + Math.cos(angle) * r1,
      y1: center + Math.sin(angle) * r1,
      x2: center + Math.cos(angle) * r2,
      y2: center + Math.sin(angle) * r2,
      isMajor,
    };
  });

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={dynamicColor} />
            <Stop offset="100%" stopColor={Colors.primaryLight} />
          </LinearGradient>
        </Defs>
        {/* Calibrated dial tick marks */}
        {ticks.map((t, i) => (
          <Line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.isMajor ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.22)'}
            strokeWidth={t.isMajor ? 1.5 : 1}
          />
        ))}
        {/* Background track */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={bgColor}
          strokeWidth={strokeWidth}
          fill="rgba(5, 8, 17, 0.55)"
        />
        {/* Active progress arc */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke="url(#progressGrad)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${center}, ${center}`}
        />
      </Svg>
      <View style={styles.textContainer}>
        {showValue && (
          <Text style={[styles.value, { color: '#F8FAFC', fontSize }]}>
            {Math.round(safeValue)}
            <Text style={[styles.percent, { color: dynamicColor, fontSize: fontSize * 0.48 }]}>%</Text>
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
    position: 'relative',
  },
  textContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  percent: {
    fontWeight: '700',
  },
  label: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sublabel: {
    ...Typography.tiny,
    color: Colors.textMuted,
  },
});
