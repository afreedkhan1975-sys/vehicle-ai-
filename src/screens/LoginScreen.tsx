import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, Animated, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useSafeTop } from '../utils/layout';
import { useCockpitLayout } from '../components/CockpitShell';

export default function LoginScreen({ navigation }: any) {
  const { login, clearError } = useAuth();
  const safeTop = useSafeTop(16);
  const { isWide } = useCockpitLayout();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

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

  const handleFillDemo = () => {
    setEmail('alex@aerotwin.ai');
    setPassword('password123');
    setErrorMsg('');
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
      const res = await login(email.trim(), password, remember);
      if (res.requiresTwoFactor) {
        navigation.navigate('OTP', {
          mode: 'login',
          challengeToken: res.challengeToken,
          maskedTarget: res.maskedTarget,
          rememberMe: remember,
          devOtp: res.devOtp,
        });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please verify credentials.');
      shake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Precision Telemetry Ambient Halos */}
      <View pointerEvents="none" style={styles.ambientGlow1} />
      <View pointerEvents="none" style={styles.ambientGlow2} />
      <View pointerEvents="none" style={styles.ambientGlow3} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: safeTop, maxWidth: isWide ? 980 : 460 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.shellRow, isWide && styles.shellRowWide]}>
            {/* Branding / Telemetry Pitch Column */}
            <View style={[styles.brandCol, isWide && styles.brandColWide]}>
              <View style={[styles.logoSection, isWide && { alignItems: 'flex-start' }]}>
                <LinearGradient
                  colors={['#0EA5E9', '#2563EB', '#4F46E5']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.logoCircle}
                >
                  <Ionicons name="hardware-chip-outline" size={30} color="#FFFFFF" />
                </LinearGradient>

                <View style={styles.badgePill}>
                  <View style={styles.badgeDot} />
                  <Text style={styles.badgeText}>AEROTWIN OS · AI TELEMATICS & TWIN</Text>
                </View>

                <Text style={[styles.appName, isWide && { textAlign: 'left', fontSize: 38 }]}>AeroTwin AI</Text>
                <Text style={[styles.subtitle, isWide && { textAlign: 'left', fontSize: 15 }]}>
                  Command-grade vehicle digital twin, live Bluetooth OBD-II telemetry & predictive diagnostics.
                </Text>
              </View>

              {isWide && (
                <View style={styles.featurePillsCol}>
                  {[
                    { icon: 'pulse-outline', title: 'Live OBD-II & ECU Bus', sub: 'Real Web Bluetooth GATT & PID inspection' },
                    { icon: 'sparkles-outline', title: 'AI Trip & Health Intelligence', sub: 'Predictive thermal, battery & route modeling' },
                    { icon: 'shield-checkmark-outline', title: 'Zero-Trust Session Security', sub: '2FA challenge + device revocation & audit' },
                  ].map((f, idx) => (
                    <View key={idx} style={styles.featureTile}>
                      <View style={styles.featureIcon}>
                        <Ionicons name={f.icon as any} size={18} color="#38BDF8" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.featureTitle}>{f.title}</Text>
                        <Text style={styles.featureSub}>{f.sub}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Auth Portal Card */}
            <Animated.View style={[styles.card, isWide && styles.cardWide, { transform: [{ translateX: shakeAnim }] }]}>
              <View pointerEvents="none" style={styles.cardTopSheen} />

              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>Operator Sign In</Text>
                  <Text style={styles.cardSub}>Authenticate to unlock cockpit telemetry</Text>
                </View>
                <View style={styles.lockPill}>
                  <Ionicons name="lock-closed" size={12} color="#10B981" />
                  <Text style={styles.lockPillText}>TLS 1.3</Text>
                </View>
              </View>

              {/* Error Banner */}
              {!!errorMsg && (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color="#F87171" />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              {/* Quick Demo Fill Button */}
              <TouchableOpacity style={styles.demoFillBtn} onPress={handleFillDemo} activeOpacity={0.75}>
                <Ionicons name="flash" size={14} color="#38BDF8" />
                <Text style={styles.demoFillText}>
                  Quick Demo Account: <Text style={styles.demoFillCode}>alex@aerotwin.ai</Text>
                </Text>
              </TouchableOpacity>

              {/* Email Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <View
                  style={[
                    styles.inputWrap,
                    emailFocused && styles.inputWrapFocused,
                    !!errorMsg && !email && styles.inputError,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={emailFocused ? '#38BDF8' : '#64748B'}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(v) => { setEmail(v); setErrorMsg(''); }}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    placeholder="name@company.com"
                    placeholderTextColor="#64748B"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {email.length > 0 && (
                    <TouchableOpacity onPress={() => setEmail('')}>
                      <Ionicons name="close-circle" size={16} color="#64748B" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Password Field */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>Password</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </TouchableOpacity>
                </View>
                <View
                  style={[
                    styles.inputWrap,
                    passwordFocused && styles.inputWrapFocused,
                    !!errorMsg && !password && styles.inputError,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={passwordFocused ? '#38BDF8' : '#64748B'}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={password}
                    onChangeText={(v) => { setPassword(v); setErrorMsg(''); }}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    placeholder="Enter your password"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showPass}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPass(!showPass)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name={showPass ? 'eye-outline' : 'eye-off-outline'} size={18} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Remember Me */}
              <View style={styles.optionRow}>
                <TouchableOpacity
                  style={styles.rememberRow}
                  onPress={() => setRemember(!remember)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.checkbox, remember && styles.checkboxActive]}>
                    {remember && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                  </View>
                  <Text style={styles.rememberText}>Keep me signed in for 30 days</Text>
                </TouchableOpacity>
              </View>

              {/* Login Button */}
              <TouchableOpacity
                style={styles.loginBtnWrap}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={loading ? ['#334155', '#1E293B'] : ['#0EA5E9', '#2563EB', '#4F46E5']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.loginGradient}
                >
                  {loading ? (
                    <Text style={styles.loginBtnText}>Authenticating...</Text>
                  ) : (
                    <>
                      <Text style={styles.loginBtnText}>Sign In to Dashboard</Text>
                      <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Register Option */}
              <View style={styles.registerRow}>
                <Text style={styles.registerPrompt}>New to AeroTwin AI? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                  <Text style={styles.registerLink}>Create an account</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>

          {/* Footer Security Badge */}
          <View style={styles.footerWrap}>
            <Ionicons name="shield-checkmark" size={15} color="#10B981" />
            <Text style={styles.footerText}>Enterprise grade 256-bit encryption · Hardware Session Guard</Text>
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
    width: 440,
    height: 440,
    borderRadius: 220,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    top: -120,
    right: -120,
  },
  ambientGlow2: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    bottom: -90,
    left: -100,
  },
  ambientGlow3: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    top: '38%',
    left: '28%',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 36 : 46,
    paddingBottom: 40,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
  },
  shellRow: {
    width: '100%',
  },
  shellRowWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 44,
  },
  brandCol: {
    marginBottom: 22,
  },
  brandColWide: {
    flex: 1,
    marginBottom: 0,
  },
  logoSection: {
    alignItems: 'center',
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 10,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
    marginRight: 7,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.9,
  },
  appName: {
    fontSize: 30,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: -0.6,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
  },
  featurePillsCol: {
    marginTop: 26,
    gap: 12,
  },
  featureTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(13, 21, 38, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    borderRadius: 14,
    padding: 12,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  featureSub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.45,
    shadowRadius: 30,
    elevation: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  cardWide: {
    width: 430,
  },
  cardTopSheen: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1,
    backgroundColor: 'rgba(56, 189, 248, 0.35)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.3,
  },
  cardSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.32)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  lockPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
  },
  demoFillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 18,
    gap: 7,
  },
  demoFillText: {
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  demoFillCode: {
    fontWeight: '800',
    color: '#38BDF8',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 7,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#070C18',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  inputWrapFocused: {
    borderColor: '#38BDF8',
    backgroundColor: '#0A1224',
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
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 20,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#070C18',
  },
  checkboxActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#38BDF8',
  },
  rememberText: {
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#38BDF8',
  },
  loginBtnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
    marginBottom: 18,
  },
  loginGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    paddingHorizontal: 20,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  dividerText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerPrompt: {
    fontSize: 13,
    color: '#94A3B8',
  },
  registerLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38BDF8',
  },
  footerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 26,
  },
  footerText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
});
