import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, KeyboardAvoidingView, Platform, ScrollView, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSafeTop } from '../utils/layout';

export default function OTPScreen({ navigation, route }: any) {
  const { user, updateUser, completeTwoFactorLogin } = useAuth();
  const safeTop = useSafeTop(14);
  const mode: 'login' | 'enroll' = route?.params?.mode === 'login' ? 'login' : 'enroll';
  const challengeToken: string | undefined = route?.params?.challengeToken;
  const maskedTarget: string | undefined = route?.params?.maskedTarget;
  const rememberMe: boolean = route?.params?.rememberMe !== false;

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(59);
  const [loading, setLoading] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(route?.params?.devOtp || null);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRefs = useRef<TextInput[]>([]);

  const requestCode = async () => {
    setErrorMsg('');
    try {
      const res =
        mode === 'login' && challengeToken
          ? await apiService.resendLoginOtp(challengeToken)
          : await apiService.sendOtp();
      if (res?.devOtp) setDevOtpHint(res.devOtp);
      setTimer(59);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to send OTP right now.');
    }
  };

  useEffect(() => {
    if (mode === 'enroll') {
      requestCode();
    }
  }, [mode]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleOtpChange = (text: string, index: number) => {
    setErrorMsg('');
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    if (text && index < 5) inputRefs.current[index + 1]?.focus();
    if (!text && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length !== 6) return;
    setLoading(true);
    setErrorMsg('');
    try {
      if (mode === 'login' && challengeToken) {
        await completeTwoFactorLogin({ challengeToken, code, rememberMe });
      } else {
        await apiService.verifyOtp(code);
        await updateUser({ twoFactorEnabled: true }).catch(() => {});
        if (Platform.OS === 'web') window.alert('Two-factor authentication verified and enabled!');
        else Alert.alert('Verified', 'Two-factor authentication verified and enabled!');
        navigation.goBack();
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || 'Invalid or expired verification code.');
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
              style={styles.iconCircle}
            >
              <Ionicons name="shield-checkmark-outline" size={28} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.title}>Two-Factor Verification</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit verification code sent to{'\n'}
              <Text style={styles.phone}>{maskedTarget || user?.phone || user?.email || 'your account'}</Text>
            </Text>
          </View>

          <View style={styles.card}>
            {!!errorMsg && (
              <Text style={{ color: '#F87171', fontSize: 12, fontWeight: '600', textAlign: 'center', marginBottom: 10 }}>
                {errorMsg}
              </Text>
            )}
            {!!devOtpHint && (
              <TouchableOpacity
                onPress={() => setOtp(devOtpHint.split(''))}
                style={{ backgroundColor: 'rgba(14, 165, 233, 0.14)', borderColor: 'rgba(56, 189, 248, 0.34)', borderWidth: 1, borderRadius: 10, padding: 8, marginBottom: 12, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 12, color: '#38BDF8', fontWeight: '700' }}>
                  Dev OTP: {devOtpHint} (Tap to auto-fill)
                </Text>
              </TouchableOpacity>
            )}
            {/* OTP Inputs */}
            <View style={styles.otpRow}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => { if (ref) inputRefs.current[index] = ref; }}
                  style={[styles.otpInput, digit ? styles.otpInputFilled : null]}
                  value={digit}
                  onChangeText={(text) => handleOtpChange(text.slice(-1), index)}
                  keyboardType="numeric"
                  maxLength={1}
                  textAlign="center"
                />
              ))}
            </View>

            {/* Timer */}
            <View style={styles.timerRow}>
              <Text style={styles.timerText}>
                {timer > 0
                  ? `Resend code in 00:${String(timer).padStart(2, '0')}`
                  : 'Code expired. '}
              </Text>
              {timer === 0 && (
                <TouchableOpacity onPress={requestCode}>
                  <Text style={styles.resendBtn}>Resend Code</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.btnWrap}
              onPress={handleVerify}
              disabled={loading || otp.some((d) => !d)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={otp.some((d) => !d) || loading ? ['#94A3B8', '#64748B'] : ['#0284C7', '#2563eb', '#1d4ed8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnGradient}
              >
                <Text style={styles.btnText}>{loading ? 'Verifying Code...' : 'Verify & Continue'}</Text>
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.secureNote}>
              <Ionicons name="shield-checkmark" size={14} color="#10B981" />
              <Text style={styles.secureText}>Secured with AES-256 fleet security protocol</Text>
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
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
    fontSize: 26,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  phone: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 22,
    gap: 8,
  },
  otpInput: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#050811',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '700',
    outlineStyle: 'none',
  } as any,
  otpInputFilled: {
    borderColor: '#0284C7',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  timerText: {
    fontSize: 13,
    color: '#64748B',
  },
  resendBtn: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
  },
  btnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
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
  secureNote: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    gap: 6,
  },
  secureText: {
    fontSize: 11,
    color: '#64748B',
  },
});
