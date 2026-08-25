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

export default function ForgotPasswordScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSent(true);
    }, 1500);
  };

  return (
    <Background>
      <StatusBar barStyle="light-content" backgroundColor="#0B1220" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.iconWrap}>
              <Text style={styles.iconText}>{sent ? '✅' : '🔐'}</Text>
            </View>
            <Text style={styles.title}>{sent ? 'Email Sent!' : 'Forgot Password?'}</Text>
            <Text style={styles.subtitle}>
              {sent
                ? 'Check your email for a password reset link. Follow the instructions to create a new password.'
                : 'No worries! Enter your email and we\'ll send you reset instructions.'}
            </Text>
          </View>

          {!sent ? (
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Email Address</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color={Colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Enter your email"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <GradientButton
                title="Send Reset Link"
                onPress={handleSend}
                loading={loading}
                icon="📨"
                size="lg"
              />

              <TouchableOpacity style={styles.backToLogin} onPress={() => navigation.navigate('Login')}>
                <Ionicons name="arrow-back" size={14} color={Colors.primary} />
                <Text style={styles.backToLoginText}>  Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.sentInfo}>
                <Text style={styles.sentLabel}>Reset link sent to:</Text>
                <Text style={styles.sentEmail}>{email}</Text>
              </View>

              <GradientButton
                title="Open Email App"
                onPress={() => {}}
                icon="📧"
                size="lg"
                style={{ marginBottom: 12 }}
              />

              <GradientButton
                title="Back to Sign In"
                onPress={() => navigation.navigate('Login')}
                variant="outline"
                size="lg"
              />

              <TouchableOpacity style={styles.resend}>
                <Text style={styles.resendText}>Didn't receive? <Text style={{ color: Colors.primary }}>Resend</Text></Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Background>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 50, paddingBottom: 40, width: '100%', maxWidth: 460, alignSelf: 'center' },
  backBtn: { marginBottom: 20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 32 },
  iconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primary + '22', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  iconText: { fontSize: 36 },
  title: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, marginBottom: 10 },
  subtitle: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, paddingHorizontal: 10 },
  card: {
    backgroundColor: Colors.card, borderRadius: Radius.xxl, padding: 24,
    borderWidth: 1, borderColor: Colors.glassBorder, ...Shadow.large,
  },
  fieldLabel: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 8 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardDark,
    borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 14,
    borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 20,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, ...Typography.body, color: Colors.textPrimary },
  backToLogin: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16 },
  backToLoginText: { ...Typography.captionBold, color: Colors.primary },
  sentInfo: { alignItems: 'center', marginBottom: 24, padding: 16, backgroundColor: Colors.success + '15', borderRadius: Radius.lg },
  sentLabel: { ...Typography.caption, color: Colors.textSecondary },
  sentEmail: { ...Typography.bodyBold, color: Colors.success, marginTop: 4 },
  resend: { alignItems: 'center', marginTop: 16 },
  resendText: { ...Typography.caption, color: Colors.textSecondary },
});
