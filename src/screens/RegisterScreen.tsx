import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GradientButton from '../components/GradientButton';
import Background from '../components/Background';
import { useAuth } from '../context/AuthContext';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// ─── Top-level Reusable Input Row (Prevents focus loss on state change) ─────
const InputField = ({
  label, icon, placeholder, value, onChangeText, keyboardType, autoCapitalize,
  warning, secureEntry, rightIcon,
}: {
  label: string; icon: string; placeholder: string; value: string;
  onChangeText: (v: string) => void; keyboardType?: any; autoCapitalize?: any;
  warning?: string; secureEntry?: boolean; rightIcon?: React.ReactNode;
}) => (
  <View>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={[styles.inputWrap, !!warning && styles.inputWarnBorder]}>
      <Ionicons name={icon as any} size={18} color={warning ? '#f59e0b' : Colors.textSecondary} style={styles.inputIcon} />
      <TextInput
        style={[styles.input, { flex: 1 }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'none'}
        autoCorrect={false}
        secureTextEntry={secureEntry}
      />
      {rightIcon}
    </View>
    {!!warning && (
      <View style={styles.warningRow}>
        <Ionicons name="warning-outline" size={13} color="#f59e0b" />
        <Text style={styles.warningText}>{warning}</Text>
      </View>
    )}
  </View>
);

export default function RegisterScreen({ navigation }: any) {
  const { register, clearError } = useAuth();

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [agree, setAgree] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // ─── Per-field inline warnings ─────────────────────────────────────────────
  const [phoneWarning, setPhoneWarning] = useState('');
  const [emailWarning, setEmailWarning] = useState('');

  // ─── Generic field updater ─────────────────────────────────────────────────
  const update = (key: string, val: string) => {
    setForm((f) => ({ ...f, [key]: val }));
    setErrorMsg('');
    clearError();
  };

  // ─── Phone: allow only digits ──────────────────────────────────────────────
  const handlePhone = (val: string) => {
    const digitsOnly = val.replace(/[^0-9]/g, '');
    if (val !== digitsOnly) {
      setPhoneWarning('⚠️ Phone number can only contain digits (0–9).');
    } else {
      setPhoneWarning('');
    }
    update('phone', digitsOnly);
  };

  // ─── Email: validate format on change ─────────────────────────────────────
  const handleEmail = (val: string) => {
    update('email', val);
    if (val.length > 0 && !isValidEmail(val)) {
      setEmailWarning('⚠️ Enter a valid email address (e.g. you@example.com).');
    } else {
      setEmailWarning('');
    }
  };

  // ─── Submit ────────────────────────────────────────────────────────────────
  const handleRegister = async () => {
    setErrorMsg('');

    if (!form.name.trim())          { setErrorMsg('Full name is required.'); return; }
    if (!form.email.trim())         { setErrorMsg('Email address is required.'); return; }
    if (!isValidEmail(form.email))  { setErrorMsg('Please enter a valid email address.'); return; }
    if (!form.phone.trim())         { setErrorMsg('Phone number is required.'); return; }
    if (form.phone.length < 7)      { setErrorMsg('Enter a valid phone number (min 7 digits).'); return; }
    if (form.password.length < 6)   { setErrorMsg('Password must be at least 6 characters.'); return; }
    if (form.password !== form.confirm) { setErrorMsg('Passwords do not match.'); return; }
    if (!agree)                     { setErrorMsg('Please agree to the Terms of Service to continue.'); return; }

    setLoading(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.phone.trim(), form.password);
      navigation.replace('Main');
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Background>
      <StatusBar barStyle="light-content" backgroundColor="#0B1220" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Back */}
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <LinearGradient colors={[Colors.secondary, Colors.secondaryDark]} style={styles.logoCircle}>
              <Text style={styles.logoIcon}>🚀</Text>
            </LinearGradient>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join AeroTwin AI and drive smarter</Text>
          </View>

          <View style={styles.card}>

            {/* ── Error Banner ── */}
            {!!errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* ── Full Name ── */}
            <InputField
              label="Full Name"
              icon="person-outline"
              placeholder="Your full name"
              value={form.name}
              onChangeText={(v) => update('name', v)}
              autoCapitalize="words"
            />

            {/* ── Email ── */}
            <InputField
              label="Email Address"
              icon="mail-outline"
              placeholder="you@example.com"
              value={form.email}
              onChangeText={handleEmail}
              keyboardType="email-address"
              warning={emailWarning}
            />

            {/* ── Phone ── */}
            <InputField
              label="Phone Number"
              icon="call-outline"
              placeholder="e.g. 9876543210"
              value={form.phone}
              onChangeText={handlePhone}
              keyboardType="phone-pad"
              warning={phoneWarning}
            />

            {/* ── Password ── */}
            <InputField
              label="Password"
              icon="lock-closed-outline"
              placeholder="Min. 6 characters"
              value={form.password}
              onChangeText={(v) => update('password', v)}
              secureEntry={!showPass}
              rightIcon={
                <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                  <Ionicons name={showPass ? 'eye-outline' : 'eye-off-outline'} size={18} color={Colors.textSecondary} />
                </TouchableOpacity>
              }
            />

            {/* ── Confirm Password ── */}
            <Text style={styles.fieldLabel}>Confirm Password</Text>
            <View style={[styles.inputWrap, form.confirm && form.confirm !== form.password ? styles.inputError : {}]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={form.confirm}
                onChangeText={(v) => update('confirm', v)}
                placeholder="Re-enter password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
              />
              {form.confirm.length > 0 && (
                <Ionicons
                  name={form.confirm === form.password ? 'checkmark-circle' : 'close-circle'}
                  size={18}
                  color={form.confirm === form.password ? Colors.success : '#ef4444'}
                />
              )}
            </View>

            {/* ── Terms ── */}
            <TouchableOpacity style={styles.termsRow} onPress={() => setAgree(!agree)}>
              <View style={[styles.checkbox, agree && styles.checkboxActive]}>
                {agree && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <Text style={styles.termsText}>
                I agree to the{' '}
                <Text style={styles.termsLink}>Terms of Service</Text>
                {' '}and{' '}
                <Text style={styles.termsLink}>Privacy Policy</Text>
              </Text>
            </TouchableOpacity>

            <GradientButton
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              disabled={!agree || loading}
              icon="✨"
              size="lg"
            />

            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Background>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 24, paddingTop: 50, paddingBottom: 40, width: '100%', maxWidth: 460, alignSelf: 'center' },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  header: { alignItems: 'center', marginBottom: 28 },
  logoCircle: {
    width: 64, height: 64, borderRadius: 32,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  logoIcon: { fontSize: 30 },
  title: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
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
    borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 4,
  },
  inputWarnBorder: { borderColor: '#f59e0b80' },
  inputError: { borderColor: '#ef444460', marginBottom: 4 },
  inputIcon: { marginRight: 10 },
  input: { ...Typography.body, color: Colors.textPrimary },
  // ── Inline warning row ──
  warningRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#f59e0b12', borderRadius: Radius.sm,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10,
    borderWidth: 1, borderColor: '#f59e0b30',
  },
  warningText: { flex: 1, fontSize: 12, color: '#f59e0b', fontWeight: '500' },
  // ── Terms ──
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 20, marginTop: 8 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5, marginTop: 2,
    borderWidth: 1.5, borderColor: Colors.textSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  termsText: { flex: 1, ...Typography.caption, color: Colors.textSecondary, lineHeight: 18 },
  termsLink: { color: Colors.primary, fontWeight: '600' },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  loginPrompt: { ...Typography.caption, color: Colors.textSecondary },
  loginLink: { ...Typography.captionBold, color: Colors.primary },
});