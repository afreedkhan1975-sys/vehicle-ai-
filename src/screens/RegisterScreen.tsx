import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useSafeTop } from '../utils/layout';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// ─── Top-level Reusable Input Row ──────────────────────────────────────────
const InputField = ({
  label, icon, placeholder, value, onChangeText, keyboardType, autoCapitalize,
  warning, secureEntry, rightIcon,
}: {
  label: string; icon: string; placeholder: string; value: string;
  onChangeText: (v: string) => void; keyboardType?: any; autoCapitalize?: any;
  warning?: string; secureEntry?: boolean; rightIcon?: React.ReactNode;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[
        styles.inputWrap,
        focused && styles.inputWrapFocused,
        !!warning && styles.inputWarnBorder,
      ]}>
        <Ionicons
          name={icon as any}
          size={18}
          color={focused ? '#0284C7' : warning ? '#F59E0B' : '#64748B'}
          style={styles.inputIcon}
        />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize={autoCapitalize ?? 'none'}
          autoCorrect={false}
          secureTextEntry={secureEntry}
        />
        {rightIcon}
      </View>
      {!!warning && (
        <View style={styles.warningRow}>
          <Ionicons name="warning-outline" size={13} color="#F59E0B" />
          <Text style={styles.warningText}>{warning}</Text>
        </View>
      )}
    </View>
  );
};

export default function RegisterScreen({ navigation }: any) {
  const { register, clearError } = useAuth();
  const safeTop = useSafeTop(14);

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
      setPhoneWarning('Phone number can only contain digits (0-9).');
    } else {
      setPhoneWarning('');
    }
    update('phone', digitsOnly);
  };

  // ─── Email: validate format on change ─────────────────────────────────────
  const handleEmail = (val: string) => {
    update('email', val);
    if (val.length > 0 && !isValidEmail(val)) {
      setEmailWarning('Enter a valid email address (e.g. you@example.com).');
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
    if (form.phone.length < 7)      { setErrorMsg('Enter a valid phone number (at least 7 digits).'); return; }
    if (!form.password)             { setErrorMsg('Password is required.'); return; }
    if (form.password.length < 8)   { setErrorMsg('Password must be at least 8 characters.'); return; }
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      setErrorMsg('Password must include at least one letter and one number.');
      return;
    }
    if (form.password !== form.confirm) { setErrorMsg('Passwords do not match.'); return; }
    if (!agree)                     { setErrorMsg('Please accept the Terms of Service to continue.'); return; }

    setLoading(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.phone.trim(), form.password);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Decorative ambient background glows */}
      <View style={styles.ambientGlow1} />
      <View style={styles.ambientGlow2} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: safeTop }]} showsVerticalScrollIndicator={false}>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>

          <View style={styles.header}>
            <LinearGradient
              colors={['#0284C7', '#2563eb', '#1d4ed8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoCircle}
            >
              <Ionicons name="person-add-outline" size={26} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join AeroTwin AI for intelligent fleet analytics</Text>
          </View>

          <View style={styles.card}>
            {!!errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#F87171" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* ── Full Name ── */}
            <InputField
              label="Full Name"
              icon="person-outline"
              placeholder="e.g. Alex Mercer"
              value={form.name}
              onChangeText={(v) => update('name', v)}
              autoCapitalize="words"
            />

            {/* ── Email ── */}
            <InputField
              label="Work or Personal Email"
              icon="mail-outline"
              placeholder="e.g. alex@example.com"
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
                  <Ionicons name={showPass ? 'eye-outline' : 'eye-off-outline'} size={18} color="#64748B" />
                </TouchableOpacity>
              }
            />

            {/* ── Confirm Password ── */}
            <View style={{ marginBottom: 14 }}>
              <Text style={styles.fieldLabel}>Confirm Password</Text>
              <View style={[styles.inputWrap, form.confirm && form.confirm !== form.password ? styles.inputError : {}]}>
                <Ionicons name="shield-checkmark-outline" size={18} color="#64748B" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={form.confirm}
                  onChangeText={(v) => update('confirm', v)}
                  placeholder="Re-enter password"
                  placeholderTextColor="#64748B"
                  secureTextEntry
                />
                {form.confirm.length > 0 && (
                  <Ionicons
                    name={form.confirm === form.password ? 'checkmark-circle' : 'close-circle'}
                    size={18}
                    color={form.confirm === form.password ? '#10B981' : '#DC2626'}
                  />
                )}
              </View>
            </View>

            {/* ── Terms ── */}
            <TouchableOpacity style={styles.termsRow} onPress={() => setAgree(!agree)} activeOpacity={0.7}>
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

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.btnWrap}
              onPress={handleRegister}
              disabled={!agree || loading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={(!agree || loading) ? ['#94A3B8', '#64748B'] : ['#0284C7', '#2563eb', '#1d4ed8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnGradient}
              >
                <Text style={styles.btnText}>
                  {loading ? 'Creating Account...' : 'Get Started Now'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  ambientGlow1: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(2, 132, 199, 0.07)',
    top: -80,
    right: -100,
  },
  ambientGlow2: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
    bottom: -60,
    left: -80,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 30 : 45,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#F87171',
    fontSize: 13,
    fontWeight: '500',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  inputWrapFocused: {
    borderColor: '#0284C7',
    backgroundColor: '#0D1526',
  },
  inputWarnBorder: {
    borderColor: '#F59E0B',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#F8FAFC',
    fontWeight: '500',
    outlineStyle: 'none',
  } as any,
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  warningText: {
    flex: 1,
    fontSize: 11,
    color: '#FBBF24',
    fontWeight: '500',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 18,
    marginTop: 4,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D1526',
    marginTop: 1,
  },
  checkboxActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  termsLink: {
    color: '#38BDF8',
    fontWeight: '600',
  },
  btnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 16,
  },
  btnGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    paddingHorizontal: 20,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginPrompt: {
    fontSize: 13,
    color: '#64748B',
  },
  loginLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
  },
});