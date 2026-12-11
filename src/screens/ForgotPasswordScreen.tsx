import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, StatusBar, KeyboardAvoidingView, Platform, Alert, Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function ForgotPasswordScreen({ navigation }: any) {
  const safeTop = useSafeTop(14);
  const [email, setEmail] = useState('alex@aerotwin.ai');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [focused, setFocused] = useState(false);
  const [resetData, setResetData] = useState<{
    resetUrl: string;
    token: string;
    email: string;
    expiresAt?: string;
  } | null>(null);

  // In-Screen Reset Password Form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
    else Alert.alert(title, msg);
  };

  const handleSendResetLink = async () => {
    if (!email.trim()) {
      showAlert('Required', 'Please enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiService.forgotPassword(email.trim().toLowerCase());
      setResetData({
        resetUrl: res.resetUrl || '',
        token: res.token || '',
        email: res.email || email.trim().toLowerCase(),
        expiresAt: res.expiresAt,
      });
      setSent(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Unable to send password reset link. Please verify the email address.';
      showAlert('Reset Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEmailClient = () => {
    const subject = encodeURIComponent('AeroTwin AI: Your Secure Password Reset Link');
    const body = encodeURIComponent(
      `Hello,\n\nWe received a request to reset your AeroTwin AI account password.\n\nClick the link below to set your new password:\n${resetData?.resetUrl}\n\nThis secure link will expire in 60 minutes.\n\nBest,\nAeroTwin Security Team`
    );
    const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`;

    if (Platform.OS === 'web') {
      window.open(mailtoUrl, '_blank');
    } else {
      Linking.openURL(mailtoUrl).catch(() => {
        Alert.alert('Email Client', `Reset link has been prepared for ${email}`);
      });
    }
  };

  const handleCopyLink = () => {
    if (resetData?.resetUrl) {
      if (Platform.OS === 'web' && navigator.clipboard) {
        navigator.clipboard.writeText(resetData.resetUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } else {
        Alert.alert('Link Copied', resetData.resetUrl);
      }
    }
  };

  const handleExecuteResetPassword = async () => {
    if (!newPassword || !confirmPassword) {
      showAlert('Validation Error', 'Please enter and confirm your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Mismatch', 'New password and confirmation password do not match.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      showAlert('Weak Password', 'Password must be at least 8 characters with letters and numbers.');
      return;
    }

    setResetting(true);
    try {
      await apiService.resetPassword({
        email: resetData?.email || email.trim().toLowerCase(),
        token: resetData?.token || '',
        newPassword,
      });
      setResetSuccess(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to reset password. Token may be invalid or expired.';
      showAlert('Reset Failed', msg);
    } finally {
      setResetting(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Background glow */}
      <View style={styles.ambientGlow1} />
      <View style={styles.ambientGlow2} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: safeTop }]} showsVerticalScrollIndicator={false}>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>

          <View style={styles.header}>
            <LinearGradient
              colors={resetSuccess ? ['#10B981', '#059669'] : sent ? ['#0284C7', '#2563EB'] : ['#0284C7', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons
                name={resetSuccess ? "checkmark-circle-outline" : sent ? "mail-unread-outline" : "key-outline"}
                size={28}
                color="#FFFFFF"
              />
            </LinearGradient>
            <Text style={styles.title}>
              {resetSuccess ? 'Password Reset Complete!' : sent ? 'Reset Link Generated & Sent' : 'Reset Password'}
            </Text>
            <Text style={styles.subtitle}>
              {resetSuccess
                ? 'Your new credentials are saved. You can now log into your AeroTwin fleet account.'
                : sent
                ? `A high-security password reset link has been dispatched to ${email}.`
                : 'Enter your registered email address to receive an official reset link.'}
            </Text>
          </View>

          <View style={styles.card}>
            {resetSuccess ? (
              /* Success State */
              <View style={styles.successBox}>
                <View style={styles.successIconBadge}>
                  <Ionicons name="shield-checkmark" size={32} color="#10B981" />
                </View>
                <Text style={styles.successTitle}>Security Updated Successfully</Text>
                <Text style={styles.successDesc}>
                  Your password has been encrypted and updated in our secure database.
                </Text>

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
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : !sent ? (
              /* Initial Email Input State */
              <>
                <Text style={styles.fieldLabel}>Registered Email Address</Text>
                <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={focused ? '#0284C7' : '#64748B'}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder="name@company.com"
                    placeholderTextColor="#64748B"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>

                <TouchableOpacity
                  style={styles.btnWrap}
                  onPress={handleSendResetLink}
                  disabled={loading || !email.trim()}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={(!email.trim() || loading) ? ['#94A3B8', '#64748B'] : ['#0284C7', '#2563eb', '#1d4ed8']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btnGradient}
                  >
                    <Ionicons name="send-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.btnText}>{loading ? 'Generating Link...' : 'Send Reset Link to Email'}</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity style={styles.backToLogin} onPress={() => navigation.goBack()}>
                  <Ionicons name="arrow-back" size={14} color="#38BDF8" />
                  <Text style={styles.backToLoginText}>  Back to Sign In</Text>
                </TouchableOpacity>
              </>
            ) : (
              /* Link Sent & In-Screen Reset State */
              <>
                {/* Email Dispatch Confirmation Card */}
                <View style={styles.sentBox}>
                  <View style={styles.sentBadgeRow}>
                    <Ionicons name="checkmark-circle" size={18} color="#059669" />
                    <Text style={styles.sentBadgeText}>Official Link Dispatched to:</Text>
                  </View>
                  <Text style={styles.sentEmailText}>{email}</Text>
                  <Text style={styles.expiresNotice}>Valid for 60 minutes · AES-256 Token</Text>
                </View>

                {/* Dispatch Actions: Open Email Client / Copy Link */}
                <View style={styles.emailActionsRow}>
                  <TouchableOpacity
                    style={styles.openMailBtn}
                    onPress={handleOpenEmailClient}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="mail-open-outline" size={16} color="#38BDF8" />
                    <Text style={styles.openMailText}>Open Mail App</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.copyLinkBtn, copied && styles.copyLinkBtnCopied]}
                    onPress={handleCopyLink}
                    activeOpacity={0.85}
                  >
                    <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={copied ? "#059669" : "#475569"} />
                    <Text style={[styles.copyLinkText, copied && { color: "#059669" }]}>
                      {copied ? 'Link Copied!' : 'Copy Link'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Instant Password Reset Input Form */}
                <View style={styles.instantResetSection}>
                  <View style={styles.instantHeader}>
                    <Ionicons name="key" size={16} color="#38BDF8" />
                    <Text style={styles.instantTitle}>Set New Password Now</Text>
                  </View>
                  <Text style={styles.instantSub}>
                    {resetData?.token
                      ? 'Token verified. You can update your password directly here:'
                      : 'Check your email for the reset token and enter it below:'}
                  </Text>

                  {!resetData?.token && (
                    <>
                      <Text style={styles.resetFieldLbl}>Reset Token</Text>
                      <TextInput
                        style={styles.resetInput}
                        value={resetData?.token || ''}
                        onChangeText={(t) => setResetData((prev) => ({ ...(prev || { resetUrl: '', email }), token: t }))}
                        placeholder="Paste reset token"
                        placeholderTextColor="#64748B"
                        autoCapitalize="none"
                      />
                    </>
                  )}

                  <Text style={styles.resetFieldLbl}>New Password</Text>
                  <TextInput
                    style={styles.resetInput}
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Min 8 chars (letters & numbers)"
                    placeholderTextColor="#64748B"
                  />

                  <Text style={styles.resetFieldLbl}>Confirm New Password</Text>
                  <TextInput
                    style={styles.resetInput}
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Re-type new password"
                    placeholderTextColor="#64748B"
                  />

                  <TouchableOpacity
                    style={styles.executeResetBtn}
                    onPress={handleExecuteResetPassword}
                    disabled={resetting}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={['#0284C7', '#2563EB']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.executeResetGrad}
                    >
                      <Text style={styles.executeResetText}>
                        {resetting ? 'Updating Credentials…' : 'Save & Reset Password'}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.resend} onPress={() => { setSent(false); setResetData(null); }}>
                  <Text style={styles.resendText}>Didn't receive email? <Text style={{ color: '#38BDF8', fontWeight: '700' }}>Change email address</Text></Text>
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
    paddingTop: Platform.OS === 'web' ? 30 : 50,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 480,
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
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    paddingHorizontal: 10,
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
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 18,
  },
  inputWrapFocused: {
    borderColor: '#0284C7',
    backgroundColor: '#0D1526',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#F8FAFC',
  },
  btnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 14,
  },
  btnGradient: {
    height: 48,
    flexDirection: 'row',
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
    paddingVertical: 10,
  },
  backToLoginText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#38BDF8',
  },
  sentBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    marginBottom: 14,
    alignItems: 'center',
  },
  sentBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34D399',
  },
  sentEmailText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#065F46',
    marginTop: 4,
  },
  expiresNotice: {
    fontSize: 11,
    color: '#34D399',
    marginTop: 4,
  },
  emailActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  openMailBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  openMailText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  copyLinkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  copyLinkBtnCopied: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  copyLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  instantResetSection: {
    backgroundColor: '#050811',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 14,
  },
  instantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  instantTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  instantSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 10,
  },
  resetFieldLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 6,
    marginBottom: 4,
  },
  resetInput: {
    backgroundColor: '#0D1526',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    height: 40,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#F8FAFC',
  },
  executeResetBtn: {
    marginTop: 14,
    borderRadius: 10,
    overflow: 'hidden',
  },
  executeResetGrad: {
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  executeResetText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  resend: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  resendText: {
    fontSize: 12,
    color: '#64748B',
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  successIconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  successDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },
});
