import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GradientButton from '../components/GradientButton';
import Background from '../components/Background';

export default function OTPScreen({ navigation }: any) {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(59);
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef<TextInput[]>([]);
  const successAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    if (text && index < 5) inputRefs.current[index + 1]?.focus();
    if (!text && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handleVerify = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      navigation.replace('Main');
    }, 1500);
  };

  return (
    <Background>
      <StatusBar barStyle="light-content" backgroundColor="#0B1220" />

      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Text style={styles.icon}>📱</Text>
        </View>
        <Text style={styles.title}>OTP Verification</Text>
        <Text style={styles.subtitle}>
          We've sent a 6-digit code to{'\n'}
          <Text style={styles.phone}>+91 98765 43210</Text>
        </Text>

        <View style={styles.card}>
          {/* OTP Inputs */}
          <View style={styles.otpRow}>
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => { if (ref) inputRefs.current[index] = ref; }}
                style={[styles.otpInput, digit && styles.otpInputFilled]}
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
              <TouchableOpacity onPress={() => setTimer(59)}>
                <Text style={styles.resendBtn}>Resend OTP</Text>
              </TouchableOpacity>
            )}
          </View>

          <GradientButton
            title="Verify & Continue"
            onPress={handleVerify}
            loading={loading}
            disabled={otp.some((d) => !d)}
            icon="✅"
            size="lg"
          />

          <View style={styles.secureNote}>
            <Ionicons name="shield-checkmark" size={14} color={Colors.success} />
            <Text style={styles.secureText}>  Secured with AES-256 encryption</Text>
          </View>
        </View>
      </View>
    </Background>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24 },
  backBtn: { marginTop: 50, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, justifyContent: 'center', paddingBottom: 40, width: '100%', maxWidth: 460, alignSelf: 'center' },
  iconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.secondary + '22', alignItems: 'center', justifyContent: 'center',
    alignSelf: 'center', marginBottom: 20,
  },
  icon: { fontSize: 36 },
  title: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center', marginBottom: 10 },
  subtitle: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', marginBottom: 32, lineHeight: 22 },
  phone: { color: Colors.primary, fontWeight: '700' },
  card: {
    backgroundColor: Colors.card, borderRadius: Radius.xxl, padding: 28,
    borderWidth: 1, borderColor: Colors.glassBorder, ...Shadow.large,
  },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  otpInput: {
    width: 46, height: 56, borderRadius: Radius.lg,
    backgroundColor: Colors.cardDark, borderWidth: 1.5, borderColor: Colors.glassBorder,
    color: Colors.textPrimary, fontSize: 22, fontWeight: '700',
  },
  otpInputFilled: { borderColor: Colors.primary, backgroundColor: Colors.primary + '15' },
  timerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  timerText: { ...Typography.caption, color: Colors.textSecondary },
  resendBtn: { ...Typography.captionBold, color: Colors.primary },
  secureNote: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16 },
  secureText: { ...Typography.tiny, color: Colors.textMuted },
});
