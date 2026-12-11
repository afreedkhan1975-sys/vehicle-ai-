import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Image, TouchableOpacity, ScrollView,
  Alert, StatusBar, Platform, Modal, TextInput, Linking, Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { useAuth } from '../context/AuthContext';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';
import { resolveCurrentLocation } from '../utils/locationService';

export default function ProfileScreen({ navigation }: any) {
  const { user, logout, logoutAll, updateUser, changePassword } = useAuth();
  const safeTop = useSafeTop(6);

  // Modals state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [securityModalVisible, setSecurityModalVisible] = useState(false);
  const [supportModalVisible, setSupportModalVisible] = useState(false);

  // Edit Profile Form State
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editLocation, setEditLocation] = useState(user?.location === 'Not set' ? '' : (user?.location || ''));
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Security Toggles & Active Sessions
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(user?.twoFactorEnabled ?? false);
  const [biometricEnabled, setBiometricEnabled] = useState(true);
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(true);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [changePwModal, setChangePwModal] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  // Support FAQ Expanded State
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const loadActiveSessions = async () => {
    setLoadingSessions(true);
    try {
      const list = await apiService.getActiveSessions();
      setActiveSessions(list || []);
    } catch {
      setActiveSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await apiService.revokeSession(sessionId);
      setActiveSessions((prev) => prev.filter((s) => s._id !== sessionId));
    } catch {
      if (Platform.OS === 'web') window.alert('Could not revoke session.');
      else Alert.alert('Error', 'Could not revoke session.');
    }
  };

  const handleLogoutAll = async () => {
    const run = async () => {
      setSecurityModalVisible(false);
      await logoutAll();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Sign Out All Devices\n\nThis will revoke all active sessions across all phones and browsers. Continue?')) {
        await run();
      }
    } else {
      Alert.alert('Sign Out All Devices', 'This will revoke all active sessions across all devices.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Revoke All', style: 'destructive', onPress: run },
      ]);
    }
  };

  const handleLogout = async () => {
    const executeLogout = async () => {
      try {
        await logout();
      } catch (err) {
        console.error('Logout error:', err);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Sign Out of Session\n\nAre you sure you want to sign out of AeroTwin AI?')) {
        await executeLogout();
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign Out', style: 'destructive', onPress: executeLogout },
        ]
      );
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Validation Error', 'Full Name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUser({
        name: editName.trim(),
        phone: editPhone.trim(),
        location: editLocation.trim(),
      });
      setEditModalVisible(false);
      const msg = 'Your profile details have been saved successfully.';
      if (Platform.OS === 'web') {
        window.alert(`Profile Updated\n\n${msg}`);
      } else {
        Alert.alert('Profile Updated', msg);
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to update profile.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async () => {
    const show = (t: string, m: string) => {
      if (Platform.OS === 'web') window.alert(`${t}\n\n${m}`);
      else Alert.alert(t, m);
    };
    if (!currentPw || !newPw || !confirmPw) {
      show('Error', 'Please fill in all password fields.');
      return;
    }
    if (newPw !== confirmPw) {
      show('Mismatch', 'New password and confirm password do not match.');
      return;
    }
    if (newPw.length < 8 || !/[A-Za-z]/.test(newPw) || !/[0-9]/.test(newPw)) {
      show('Weak Password', 'Password must be at least 8 characters with letters and numbers.');
      return;
    }
    try {
      await changePassword(currentPw, newPw);
      setChangePwModal(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      show('Password Changed', 'Your account password has been updated securely.');
    } catch (err: any) {
      show('Update Failed', err?.message || 'Unable to update password.');
    }
  };

  const handleCallSupport = () => {
    const phone = 'tel:18002376894';
    if (Platform.OS === 'web') {
      window.open(phone, '_self');
    } else {
      Linking.openURL(phone).catch(() => {
        Alert.alert('Toll-Free Support', 'Call: 1800-237-6894 (1800-AERO-TWIN)');
      });
    }
  };

  const handleEmailSupport = () => {
    const email = 'mailto:support@aerotwin.ai?subject=AeroTwin%20Support%20Request';
    if (Platform.OS === 'web') {
      window.open(email, '_blank');
    } else {
      Linking.openURL(email).catch(() => {
        Alert.alert('Email Support', 'Contact: support@aerotwin.ai');
      });
    }
  };

  const stats = [
    { label: 'Total Trips', value: String(user?.totalTrips ?? 142), icon: 'navigate-outline', color: '#38BDF8' },
    { label: 'Total km', value: user?.totalKm ? `${user.totalKm} km` : '18.5K km', icon: 'speedometer-outline', color: '#10B981' },
    { label: 'CO₂ Saved', value: user?.co2Saved ?? '420 kg', icon: 'leaf-outline', color: '#6366F1' },
  ];

  const FAQS = [
    {
      q: 'How is the Digital Twin Health Index calculated?',
      a: 'AeroTwin continuously aggregates live OBD-II & battery telemetry across the powertrain, braking system friction wear, battery cell delta-voltage, and TPMS tire sensors into a weighted 100-point index.',
    },
    {
      q: 'How does AI Trip Planner optimize routes?',
      a: 'The planner evaluates highway speed limits, live traffic congestion, terrain elevation changes, FASTag toll costs, and real-time EV charging stations along the route to generate the best, eco, and toll-free alternatives.',
    },
    {
      q: 'How do I add documents to my Document Locker?',
      a: 'Navigate to "Digital Vehicle Document Locker" from your dashboard or profile and tap "+" to store your RC, Insurance, PUC, or Driver ID with automated expiry tracking.',
    },
    {
      q: 'Are my vehicle telemetry & documents encrypted?',
      a: 'Yes. All vehicle telematics, route histories, and compliance documents are encrypted at rest using AES-256 GCM encryption and comply with DigiLocker security standards.',
    },
  ];

  const menuItems = [
    {
      icon: 'document-lock-outline',
      label: 'Digital Vehicle Document Locker',
      sub: 'Manage RC, Insurance & PUC',
      onPress: () => navigation.navigate('DocumentLocker'),
    },
    {
      icon: 'flash-outline',
      label: 'EV Charging & Station Radar',
      sub: 'Find 120kW+ Fast Chargers & Fuel',
      onPress: () => navigation.navigate('StationFinder'),
    },
    {
      icon: 'person-outline',
      label: 'Edit Driver Profile',
      sub: 'Update name, phone & base location',
      onPress: () => {
        setEditName(user?.name || 'Alex Mercer');
        setEditPhone(user?.phone || '+91 98765 43210');
        setEditLocation(user?.location || 'Chennai, TN');
        setEditModalVisible(true);
      },
    },
    {
      icon: 'notifications-outline',
      label: 'Notifications & Alerts',
      sub: 'Service reminders & weather warnings',
      onPress: () => navigation.navigate('Notifications'),
    },
    {
      icon: 'shield-checkmark-outline',
      label: 'Privacy & Security Center',
      sub: '2FA, Active sessions & device revocation',
      onPress: () => {
        setTwoFactorEnabled(user?.twoFactorEnabled ?? false);
        setSecurityModalVisible(true);
        loadActiveSessions();
      },
    },
    {
      icon: 'help-circle-outline',
      label: 'Help & 24/7 Roadside Support',
      sub: 'Emergency hotline, FAQs & live chat',
      onPress: () => setSupportModalVisible(true),
    },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>My Account</Text>
            <Text style={styles.subtitle}>Driver profile & fleet preferences</Text>
          </View>
          <TouchableOpacity
            style={styles.editHeaderBtn}
            onPress={() => {
              setEditName(user?.name || '');
              setEditPhone(user?.phone === 'Not set' ? '' : (user?.phone || ''));
              setEditLocation(user?.location === 'Not set' ? '' : (user?.location || ''));
              setEditModalVisible(true);
            }}
          >
            <Ionicons name="create-outline" size={18} color="#38BDF8" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Avatar + Driver Info Card */}
        <GlassCard style={styles.profileCard} padding={20}>
          <View style={styles.profileSection}>
            <View style={styles.avatarRing}>
              <Image
                source={require('../../assets/profile_avatar_pro.jpg')}
                style={styles.avatar}
              />
            </View>

            <Text style={styles.name}>{user?.name ?? 'Alex Mercer'}</Text>
            <Text style={styles.email}>{user?.email ?? 'alex@aerotwin.ai'}</Text>

            <View style={styles.planBadge}>
              <Ionicons name="ribbon-outline" size={13} color="#38BDF8" />
              <Text style={styles.planText}>{user?.plan ?? 'Pro'} Edition · Verified</Text>
            </View>
          </View>
        </GlassCard>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          {stats.map((s) => (
            <GlassCard key={s.label} style={styles.statCard} padding={14}>
              <Ionicons name={s.icon as any} size={20} color={s.color} />
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </GlassCard>
          ))}
        </View>

        {/* Driver Credentials Card */}
        <GlassCard style={styles.infoCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="card-outline" size={18} color="#38BDF8" />
            <Text style={styles.sectionTitle}>Driver Credentials</Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={18} color="#64748B" />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Phone Number</Text>
              <Text style={styles.infoValue}>{user?.phone ?? '+91 98765 43210'}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={18} color="#64748B" />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Primary Base</Text>
              <Text style={styles.infoValue}>{user?.location ?? 'Chennai, TN'}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={18} color="#64748B" />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>{user?.memberSince ?? '2023'}</Text>
            </View>
          </View>
        </GlassCard>

        {/* Settings & Management Menu */}
        <GlassCard style={styles.menuCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="settings-outline" size={18} color="#38BDF8" />
            <Text style={styles.sectionTitle}>Account & Preferences</Text>
          </View>
          {menuItems.map((item, i) => (
            <React.Fragment key={item.label}>
              <TouchableOpacity style={styles.menuItem} onPress={item.onPress} activeOpacity={0.7}>
                <View style={styles.menuIconWrap}>
                  <Ionicons name={item.icon as any} size={18} color="#38BDF8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <Text style={styles.menuSub}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
              </TouchableOpacity>
              {i < menuItems.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </GlassCard>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <View style={styles.logoutContent}>
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
            <Text style={styles.logoutText}>Sign Out of Session</Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.version}>AeroTwin AI Enterprise v2.0 · Telemetry Cloud Connected</Text>
      </ScrollView>

      {/* ========================================================================= */}
      {/* 1. EDIT PROFILE MODAL */}
      {/* ========================================================================= */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalHeaderIconWrap}>
                <Ionicons name="person" size={20} color="#38BDF8" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.modalTitle}>Edit Driver Profile</Text>
                <Text style={styles.modalSub}>Update your personal details and location</Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.formLabel}>Full Name</Text>
              <TextInput
                style={styles.formInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your full name"
                placeholderTextColor="#64748B"
              />

              <Text style={styles.formLabel}>Phone Number</Text>
              <TextInput
                style={styles.formInput}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="+91 98765 43210"
                placeholderTextColor="#64748B"
                keyboardType="phone-pad"
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                <Text style={[styles.formLabel, { marginTop: 0 }]}>Primary Base / City</Text>
                <TouchableOpacity
                  onPress={async () => {
                    setDetectingLoc(true);
                    try {
                      const loc = await resolveCurrentLocation();
                      if (loc.coords) {
                        setEditLocation(loc.label);
                      } else {
                        const msg = loc.message || 'Location permission unavailable. Enter your city manually.';
                        if (Platform.OS === 'web') window.alert(msg);
                        else Alert.alert('Location', msg);
                      }
                    } finally {
                      setDetectingLoc(false);
                    }
                  }}
                  disabled={detectingLoc}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                >
                  <Ionicons name="locate-outline" size={14} color="#38BDF8" />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#38BDF8' }}>
                    {detectingLoc ? 'Detecting…' : 'Detect GPS'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.formInput}
                value={editLocation}
                onChangeText={setEditLocation}
                placeholder="e.g. Delhi, Hyderabad, Bangalore"
                placeholderTextColor="#64748B"
              />

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveProfile}
                disabled={savingProfile}
                activeOpacity={0.85}
              >
                <LinearGradient colors={['#0284C7', '#2563EB']} style={styles.saveBtnGrad}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>{savingProfile ? 'Saving Changes…' : 'Save Changes'}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========================================================================= */}
      {/* 2. PRIVACY & SECURITY CENTER MODAL */}
      {/* ========================================================================= */}
      <Modal visible={securityModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalHeaderIconWrap, { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.35)' }]}>
                <Ionicons name="shield-checkmark" size={20} color="#059669" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.modalTitle}>Privacy & Security Hub</Text>
                <Text style={styles.modalSub}>256-bit encryption & device authentication</Text>
              </View>
              <TouchableOpacity onPress={() => setSecurityModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              
              {/* Security Status Box */}
              <View style={styles.securityStatusBox}>
                <Ionicons name="lock-closed" size={20} color="#10B981" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.securityStatusTitle}>AES-256 Cloud Encryption Active</Text>
                  <Text style={styles.securityStatusDesc}>All OBD-II telematics & vehicle documents are end-to-end encrypted.</Text>
                </View>
              </View>

              {/* Toggles */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleLabel}>Two-Factor Authentication (2FA)</Text>
                  <Text style={styles.toggleSub}>Require SMS / Email OTP on new device sign-in</Text>
                </View>
                <Switch
                  value={twoFactorEnabled}
                  onValueChange={async (val) => {
                    setTwoFactorEnabled(val);
                    try {
                      await updateUser({ twoFactorEnabled: val });
                    } catch {}
                  }}
                  trackColor={{ false: '#334155', true: '#0284C7' }}
                  thumbColor={twoFactorEnabled ? '#0284C7' : '#94A3B8'}
                />
              </View>

              <TouchableOpacity
                onPress={() => {
                  setSecurityModalVisible(false);
                  navigation.navigate('OTP');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: 'rgba(14, 165, 233, 0.14)',
                  borderWidth: 1,
                  borderColor: 'rgba(56, 189, 248, 0.34)',
                  marginBottom: 12,
                }}
              >
                <Ionicons name="shield-checkmark-outline" size={16} color="#38BDF8" />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#38BDF8' }}>Verify 2FA via 6-Digit OTP</Text>
              </TouchableOpacity>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleLabel}>Biometric App Lock</Text>
                  <Text style={styles.toggleSub}>Require FaceID / Fingerprint to open app</Text>
                </View>
                <Switch
                  value={biometricEnabled}
                  onValueChange={setBiometricEnabled}
                  trackColor={{ false: '#334155', true: '#0284C7' }}
                  thumbColor={biometricEnabled ? '#0284C7' : '#94A3B8'}
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleLabel}>Cloud Telemetry Sync</Text>
                  <Text style={styles.toggleSub}>Continuous live cloud backup of trip logs</Text>
                </View>
                <Switch
                  value={cloudSyncEnabled}
                  onValueChange={setCloudSyncEnabled}
                  trackColor={{ false: '#334155', true: '#0284C7' }}
                  thumbColor={cloudSyncEnabled ? '#0284C7' : '#94A3B8'}
                />
              </View>

              {/* Active Sessions */}
              <View style={styles.activeSessionsCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={[styles.sessionHeaderTitle, { marginBottom: 0 }]}>
                    ACTIVE SESSIONS ({activeSessions.length})
                  </Text>
                  <TouchableOpacity onPress={handleLogoutAll}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#F87171' }}>Sign Out All</Text>
                  </TouchableOpacity>
                </View>
                {loadingSessions ? (
                  <Text style={styles.sessionTime}>Loading active devices…</Text>
                ) : activeSessions.length === 0 ? (
                  <Text style={styles.sessionTime}>No active refresh sessions recorded.</Text>
                ) : (
                  activeSessions.map((sess, idx) => (
                    <View key={sess._id || idx} style={[styles.sessionItem, idx > 0 && { marginTop: 8 }]}>
                      <Ionicons name={String(sess.userAgent).toLowerCase().includes('expo') || String(sess.userAgent).toLowerCase().includes('mobile') ? 'phone-portrait-outline' : 'desktop-outline'} size={16} color="#38BDF8" />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.sessionName} numberOfLines={1}>{sess.userAgent || 'Client Device'}</Text>
                        <Text style={styles.sessionTime}>
                          IP: {sess.ip || 'Local'} · {sess.rememberMe ? '30d Persistent' : '24h Session'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleRevokeSession(sess._id)}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: 'rgba(239, 68, 68, 0.14)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.35)' }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#F87171' }}>Revoke</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>

              {/* Change Password CTA */}
              {!changePwModal ? (
                <TouchableOpacity
                  style={styles.changePwBtn}
                  onPress={() => setChangePwModal(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="key-outline" size={16} color="#38BDF8" />
                  <Text style={styles.changePwBtnText}>Change Account Password</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.changePwForm}>
                  <Text style={styles.formLabel}>Current Password</Text>
                  <TextInput
                    style={styles.formInput}
                    secureTextEntry
                    value={currentPw}
                    onChangeText={setCurrentPw}
                    placeholder="Enter current password"
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.formLabel}>New Password</Text>
                  <TextInput
                    style={styles.formInput}
                    secureTextEntry
                    value={newPw}
                    onChangeText={setNewPw}
                    placeholder="Minimum 6 characters"
                    placeholderTextColor="#64748B"
                  />
                  <Text style={styles.formLabel}>Confirm New Password</Text>
                  <TextInput
                    style={styles.formInput}
                    secureTextEntry
                    value={confirmPw}
                    onChangeText={setConfirmPw}
                    placeholder="Re-enter new password"
                    placeholderTextColor="#64748B"
                  />
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                    <TouchableOpacity
                      style={styles.cancelPwBtn}
                      onPress={() => setChangePwModal(false)}
                    >
                      <Text style={styles.cancelPwText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.submitPwBtn}
                      onPress={handleSavePassword}
                    >
                      <Text style={styles.submitPwText}>Update Password</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================================= */}
      {/* 3. HELP & 24/7 SUPPORT MODAL */}
      {/* ========================================================================= */}
      <Modal visible={supportModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalHeaderIconWrap, { backgroundColor: 'rgba(14, 165, 233, 0.14)', borderColor: 'rgba(56, 189, 248, 0.34)' }]}>
                <Ionicons name="headset" size={20} color="#38BDF8" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.modalTitle}>Help & 24/7 Roadside Hub</Text>
                <Text style={styles.modalSub}>Dedicated support & driver assistance</Text>
              </View>
              <TouchableOpacity onPress={() => setSupportModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              
              {/* Emergency Hotline & Chat Actions */}
              <View style={styles.supportActionsRow}>
                <TouchableOpacity
                  style={styles.hotlineCard}
                  onPress={handleCallSupport}
                  activeOpacity={0.85}
                >
                  <LinearGradient colors={['#0284C7', '#2563EB']} style={styles.hotlineGrad}>
                    <Ionicons name="call" size={20} color="#FFFFFF" />
                    <Text style={styles.hotlineTitle}>24/7 Toll-Free</Text>
                    <Text style={styles.hotlineSub}>1800-237-6894</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.hotlineCard}
                  onPress={handleEmailSupport}
                  activeOpacity={0.85}
                >
                  <View style={styles.emailCardContent}>
                    <Ionicons name="mail" size={20} color="#6366F1" />
                    <Text style={styles.emailCardTitle}>Email Desk</Text>
                    <Text style={styles.emailCardSub}>support@aerotwin.ai</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* AI Copilot Quick Jump */}
              <TouchableOpacity
                style={styles.aiHelpCard}
                onPress={() => {
                  setSupportModalVisible(false);
                  navigation.navigate('AIChat');
                }}
                activeOpacity={0.85}
              >
                <Ionicons name="chatbubbles" size={22} color="#38BDF8" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.aiHelpTitle}>Chat with AeroTwin AI Co-Pilot</Text>
                  <Text style={styles.aiHelpSub}>Instant answers about vehicle diagnostics & maintenance</Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color="#38BDF8" />
              </TouchableOpacity>

              {/* FAQ Accordion */}
              <Text style={styles.faqSectionTitle}>FREQUENTLY ASKED QUESTIONS</Text>
              {FAQS.map((faq, i) => {
                const isExpanded = expandedFaq === i;
                return (
                  <View key={i} style={styles.faqItem}>
                    <TouchableOpacity
                      style={styles.faqHeader}
                      onPress={() => setExpandedFaq(isExpanded ? null : i)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.faqQuestion}>{faq.q}</Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color="#64748B"
                      />
                    </TouchableOpacity>
                    {isExpanded && (
                      <View style={styles.faqBody}>
                        <Text style={styles.faqAnswer}>{faq.a}</Text>
                      </View>
                    )}
                  </View>
                );
              })}

            </ScrollView>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 20 : 45,
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  editHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  profileCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  profileSection: {
    alignItems: 'center',
  },
  avatarRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: '#0284C7',
    padding: 3,
    marginBottom: 10,
    backgroundColor: '#0D1526',
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 35,
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  email: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    marginTop: 8,
  },
  planText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 14,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  infoCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoText: {
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#0B1221',
    marginVertical: 10,
  },
  menuCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  menuLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  menuSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  logoutBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F87171',
  },
  version: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 460,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalHeaderIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  modalSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    gap: 8,
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 6,
  },
  formInput: {
    backgroundColor: '#050811',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: '#F8FAFC',
  },
  saveBtn: {
    marginTop: 18,
    borderRadius: 12,
    overflow: 'hidden',
  },
  saveBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  securityStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    marginBottom: 14,
  },
  securityStatusTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34D399',
  },
  securityStatusDesc: {
    fontSize: 10,
    color: '#065F46',
    marginTop: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  toggleSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  activeSessionsCard: {
    backgroundColor: '#050811',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  sessionHeaderTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sessionName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  sessionTime: {
    fontSize: 10,
    color: '#64748B',
  },
  sessionBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sessionBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#34D399',
  },
  changePwBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    borderRadius: 10,
    height: 42,
    marginTop: 14,
  },
  changePwBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  changePwForm: {
    backgroundColor: '#050811',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  cancelPwBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelPwText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  submitPwBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitPwText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  supportActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  hotlineCard: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  hotlineGrad: {
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hotlineTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  hotlineSub: {
    fontSize: 10,
    color: '#E0F2FE',
    marginTop: 1,
  },
  emailCardContent: {
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(129, 140, 248, 0.16)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  emailCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4338CA',
    marginTop: 4,
  },
  emailCardSub: {
    fontSize: 10,
    color: '#6366F1',
    marginTop: 1,
  },
  aiHelpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    marginBottom: 16,
  },
  aiHelpTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  aiHelpSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  faqSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  faqItem: {
    backgroundColor: '#050811',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 8,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
  },
  faqQuestion: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
    flex: 1,
    marginRight: 8,
  },
  faqBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
    paddingTop: 8,
  },
  faqAnswer: {
    fontSize: 11,
    color: '#94A3B8',
    lineHeight: 16,
  },
});