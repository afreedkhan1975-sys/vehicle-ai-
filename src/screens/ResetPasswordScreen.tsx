import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, StatusBar, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function ResetPasswordScreen({ route, navigation }: any) {
  const safeTop = useSafeTop(14);
  const tokenFromRoute = route?.params?.token || '';
  const emailFromRoute = route?.params?.email || 'alex@aerotwin.ai';

  const [email, setEmail] = useState(emailFromRoute);
  const [token, setToken] = useState(tokenFromRoute);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
    else Alert.alert(title, msg);
  };

  const handleReset = async () => {
    setErrorMsg('');
    if (!email.trim() || !token.trim()) {
      showAlert('Required Fields', 'Please enter your email and password reset token.');
      return;
    }
    if (!newPassword || !confirmPassword) {
      showAlert('Validation', 'Please enter and confirm your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Mismatch', 'New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      showAlert('Weak Password', 'Password must be at least 8 characters with letters and numbers.');
      return;
    }

    setLoading(true);
    try {
      await apiService.resetPassword({
        email: email.trim().toLowerCase(),
        token: token.trim(),
        newPassword,
      });
      setSuccess(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Invalid or expired reset token. Please request a new reset link.';
      setErrorMsg(msg);
      showAlert('Reset Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Ambient background glows */}
      <View style={styles.ambientGlow1} />
      <View style={styles.ambientGlow2} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: safeTop }]} showsVerticalScrollIndicator={false}>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('Login')}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>

          <View style={styles.header}>
            <LinearGradient
              colors={success ? ['#10B981', '#059669'] : ['#0284C7', '#2563EB']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name={success ? "checkmark-circle" : "lock-open-outline"} size={28} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.title}>{success ? 'Password Updated!' : 'Set New Password'}</Text>
            <Text style={styles.subtitle}>
              {success
                ? 'Your password has been securely updated. You can now log into your AeroTwin fleet account.'
                : 'Create a new secure password for your account.'}
            </Text>
          </View>

          <View style={styles.card}>
            {success ? (
              <View style={styles.successContainer}>
                <TouchableOpacity
                  style={styles.btnWrap}
                  onPress={() => navigation.navigate('Login')}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#0284C7', '#2563eb', '#1d4ed8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btnGradient}
                  >
                    <Text style={styles.btnText}>Proceed to Sign In</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {!!errorMsg && (
                  <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.14)', borderColor: 'rgba(239, 68, 68, 0.35)', borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 12 }}>
                    <Text style={{ color: '#F87171', fontSize: 12, fontWeight: '600' }}>{errorMsg}</Text>
                  </View>
                )}

                <Text style={styles.fieldLabel}>Account Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!route?.params?.email}
                />

                {!tokenFromRoute && (
                  <>
                    <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Reset Token</Text>
                    <TextInput
                      style={styles.input}
                      value={token}
                      onChangeText={setToken}
                      autoCapitalize="none"
                      placeholder="Paste reset token from email"
                      placeholderTextColor="#64748B"
                    />
                  </>
                )}

                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>New Password</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min 8 chars, letters & numbers"
                  placeholderTextColor="#64748B"
                />

                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Confirm New Password</Text>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter password"
                  placeholderTextColor="#64748B"
                />

                <TouchableOpacity
                  style={styles.btnWrap}
                  onPress={handleReset}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={loading ? ['#94A3B8', '#64748B'] : ['#0284C7', '#2563eb', '#1d4ed8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btnGradient}
                  >
                    <Text style={styles.btnText}>{loading ? 'Updating Password...' : 'Save New Password'}</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity style={styles.backToLogin} onPress={() => navigation.navigate('Login')}>
                  <Ionicons name="arrow-back" size={14} color="#38BDF8" />
                  <Text style={styles.backToLoginText}>  Back to Sign In</Text>
                </TouchableOpacity>
              </>
            )}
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
    paddingTop: Platform.OS === 'web' ? 40 : 50,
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
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    padding: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#050811',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 13,
    color: '#F8FAFC',
  },
  btnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 18,
    marginBottom: 12,
  },
  btnGradient: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  backToLogin: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  backToLoginText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#38BDF8',
  },
  successContainer: {
    alignItems: 'center',
  },
});
