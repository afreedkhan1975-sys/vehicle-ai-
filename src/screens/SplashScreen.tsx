import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography } from '../theme';
import { useAuth } from '../context/AuthContext';

const { height } = Dimensions.get('window');

export default function SplashScreen({ navigation }: any) {
  const { isLoading, token } = useAuth();
  const logoAnim = useRef(new Animated.Value(0)).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const hasNavigated = useRef(false);

  useEffect(() => {
    // Animations
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
      Animated.timing(taglineAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    // Wait for auth check to finish, then route
    if (!isLoading && !hasNavigated.current) {
      hasNavigated.current = true;
      const delay = setTimeout(() => {
        if (token) {
          navigation.replace('Main');
        } else {
          navigation.replace('Login');
        }
      }, 2800);
      return () => clearTimeout(delay);
    }
  }, [isLoading, token]);

  return (
    <LinearGradient colors={['#0B1220', '#0F1A2E', '#1E293B']} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1220" />

      {/* Background glow circles */}
      <View style={styles.glowCircle1} />
      <View style={styles.glowCircle2} />

      {/* Logo */}
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoAnim,
            transform: [
              { scale: pulseAnim },
              {
                translateY: logoAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [40, 0],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.logoCircle}>
          <Text style={styles.logoIcon}>🤖</Text>
        </LinearGradient>
        <Text style={styles.appName}>AeroTwin AI</Text>
        <View style={styles.taglinePill}>
          <Text style={styles.tagline}>Drive Smarter. Travel Safer.</Text>
        </View>
      </Animated.View>

      {/* Footer */}
      <Animated.View style={[styles.footer, { opacity: taglineAnim }]}>
        <View style={styles.dotsRow}>
          <View style={[styles.dot, { backgroundColor: Colors.primary }]} />
          <View style={[styles.dot, { backgroundColor: Colors.secondary }]} />
          <View style={[styles.dot, { backgroundColor: Colors.success }]} />
        </View>
        <Text style={styles.footerText}>AI-Powered Vehicle Intelligence</Text>
        <Text style={styles.version}>Version 2.0 · Premium Edition</Text>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glowCircle1: {
    position: 'absolute', width: 300, height: 300, borderRadius: 150,
    backgroundColor: Colors.primary + '12', top: height * 0.15, left: -60,
  },
  glowCircle2: {
    position: 'absolute', width: 250, height: 250, borderRadius: 125,
    backgroundColor: Colors.secondary + '10', bottom: height * 0.2, right: -40,
  },
  logoWrap: { alignItems: 'center', marginBottom: 40 },
  logoCircle: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6, shadowRadius: 20, elevation: 20,
  },
  logoIcon: { fontSize: 48 },
  appName: { fontSize: 36, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5, marginBottom: 10 },
  taglinePill: {
    backgroundColor: Colors.glassLight, paddingHorizontal: 20, paddingVertical: 8,
    borderRadius: 999, borderWidth: 1, borderColor: Colors.glassBorder,
  },
  tagline: { color: Colors.textSecondary, fontSize: 14, fontWeight: '500', letterSpacing: 0.3 },
  footer: { position: 'absolute', bottom: 60, alignItems: 'center' },
  dotsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  footerText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginBottom: 4 },
  version: { color: Colors.textMuted, fontSize: 11, fontWeight: '400' },
});