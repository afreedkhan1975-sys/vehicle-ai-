import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, Animated, StatusBar, Dimensions, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GradientButton from '../components/GradientButton';
import Background from '../components/Background';
import { useAuth } from '../context/AuthContext';

const { height } = Dimensions.get('window');

export default function LoginScreen({ navigation }: any) {
  const { login, clearError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 80, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 80, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 80, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 80, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 80, useNativeDriver: true }),
    ]).start();
  };

  const handleLogin = async () => {
    setErrorMsg('');
    clearError();

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      shake();
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      shake();
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      navigation.replace('Main');
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please try again.');
      shake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Background>
      <StatusBar barStyle="light-content" backgroundColor="#0B1220" />

      {/* Background glow */}
      <View style={styles.glow1} />
      <View style={styles.glow2} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Logo */}
          <View style={styles.logoSection}>
            <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.logoCircle}>
              <Text style={styles.logoIcon}>🤖</Text>
            </LinearGradient>
            <Text style={styles.appName}>AeroTwin AI</Text>
            <Text style={styles.subtitle}>Sign in to your account</Text>
          </View>

          {/* Card */}
          <Animated.View style={[styles.card, { transform: [{ translateX: shakeAnim }] }]}>

            {/* Error Banner */}
            {!!errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* Email */}
            <Text style={styles.fieldLabel}>Email Address</Text>
            <View style={[styles.inputWrap, !!errorMsg && !email && styles.inputError]}>
              <Ionicons name="mail-outline" size={18} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(v) => { setEmail(v); setErrorMsg(''); }}
                placeholder="Enter your email"
                placeholderTextColor={Colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Password */}
            <Text style={styles.fieldLabel}>Password</Text>
            <View style={[styles.inputWrap, !!errorMsg && !password && styles.inputError]}>
              <Ionicons name="lock-closed-outline" size={18} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={(v) => { setPassword(v); setErrorMsg(''); }}
                placeholder="Enter your password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry={!showPass}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                <Ionicons name={showPass ? 'eye-outline' : 'eye-off-outline'} size={18} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Remember + Forgot */}
            <View style={styles.optionRow}>
              <TouchableOpacity style={styles.rememberRow} onPress={() => setRemember(!remember)}>
                <View style={[styles.checkbox, remember && styles.checkboxActive]}>
                  {remember && <Ionicons name="checkmark" size={12} color="#fff" />}
                </View>
                <Text style={styles.rememberText}>Remember me</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <GradientButton
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              icon="🔐"
              style={styles.loginBtn}
              size="lg"
            />

            {/* Divider */}
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Register */}
            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.registerLink}>Create Account</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Footer */}
          <Text style={styles.footer}>🔒 Secured with end-to-end encryption</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Background>
  );
}

const styles = StyleSheet.create({
  glow1: {
    position: 'absolute', width: 280, height: 280, borderRadius: 140,
    backgroundColor: Colors.primary + '0E', top: 50, right: -80,
  },
  glow2: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: Colors.secondary + '0C', bottom: 100, left: -60,
  },
  scroll: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40, width: '100%', maxWidth: 460, alignSelf: 'center' },
  logoSection: { alignItems: 'center', marginBottom: 32 },
  logoCircle: {
    width: 72, height: 72, borderRadius: 36,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5, shadowRadius: 14, elevation: 12,
  },
  logoIcon: { fontSize: 34 },
  appName: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
  subtitle: { ...Typography.body, color: Colors.textSecondary },
  card: {
    backgroundColor: Colors.card, borderRadius: Radius.xxl,
    padding: 24, borderWidth: 1, borderColor: Colors.glassBorder, ...Shadow.large,
  },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#ef444415', borderWidth: 1, borderColor: '#ef444440',
    borderRadius: Radius.md, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 16,
  },
  errorText: { flex: 1, color: '#ef4444', fontSize: 13, fontWeight: '500' },
  fieldLabel: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 8, marginTop: 4 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.cardDark, borderRadius: Radius.lg,
    paddingHorizontal: 14, paddingVertical: 14,
    borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 14,
  },
  inputError: { borderColor: '#ef444460' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, ...Typography.body, color: Colors.textPrimary },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5,
    borderWidth: 1.5, borderColor: Colors.textSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  rememberText: { ...Typography.caption, color: Colors.textSecondary },
  forgotText: { ...Typography.captionBold, color: Colors.primary },
  loginBtn: { marginBottom: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.divider },
  dividerText: { ...Typography.caption, color: Colors.textMuted },
  registerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  registerPrompt: { ...Typography.caption, color: Colors.textSecondary },
  registerLink: { ...Typography.captionBold, color: Colors.primary },
  footer: { textAlign: 'center', ...Typography.tiny, color: Colors.textMuted, marginTop: 24 },
});