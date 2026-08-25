import React from 'react';
import {
  View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Alert, StatusBar, Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GlassCard from '../components/GlassCard';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen({ navigation }: any) {
  const { user, logout, updateUser } = useAuth();

  const handleLogout = async () => {
    const executeLogout = async () => {
      await logout();
      navigation.replace('Login');
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Sign Out\n\nAre you sure you want to sign out?')) {
        await executeLogout();
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Sign Out',
            style: 'destructive',
            onPress: executeLogout,
          },
        ]
      );
    }
  };

  const handleEditProfile = () => {
    const saveNewName = async (newName?: string) => {
      if (newName && newName.trim()) {
        await updateUser({ name: newName.trim() });
        const msg = `Your name has been updated to "${newName.trim()}".`;
        if (Platform.OS === 'web') {
          window.alert(`Profile Updated\n\n${msg}`);
        } else {
          Alert.alert('Profile Updated', msg);
        }
      }
    };

    if (Platform.OS === 'web') {
      const val = window.prompt('Edit Full Name:\nEnter your updated full name below:', user?.name || '');
      if (val !== null) saveNewName(val);
    } else {
      Alert.prompt(
        'Edit Full Name',
        'Enter your updated full name below:',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Save Name',
            onPress: (val?: string) => val && saveNewName(val),
          },
        ],
        'plain-text',
        user?.name || ''
      );
    }
  };

  const stats = [
    { label: 'Total Trips', value: String(user?.totalTrips ?? 0), icon: 'map', color: Colors.primary },
    { label: 'Total km', value: String(user?.totalKm ?? 0), icon: 'speedometer', color: Colors.success },
    { label: 'CO₂ Saved', value: user?.co2Saved ?? '0 tons', icon: 'leaf', color: Colors.secondary },
  ];

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  const menuItems = [
    { icon: 'person-outline', label: 'Edit Full Name', onPress: handleEditProfile },
    { icon: 'notifications-outline', label: 'Notifications', onPress: () => navigation.navigate('Notifications') },
    { icon: 'shield-checkmark-outline', label: 'Privacy & Security', onPress: () => showAlert('Security', 'Your account is secured with 256-bit encryption.') },
    { icon: 'help-circle-outline', label: 'Help & Support', onPress: () => showAlert('Support', 'Contact support at support@aerotwin.ai') },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Header */}
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>My Profile</Text>
            <Text style={styles.subtitle}>Account settings & driver credentials</Text>
          </View>
          <TouchableOpacity style={styles.editHeaderBtn} onPress={handleEditProfile}>
            <Ionicons name="create-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Avatar + Driver Info Card */}
        <GlassCard style={styles.profileCard} padding={20}>
          <View style={styles.profileSection}>
            <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.avatarRing}>
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitial}>
                    {user?.name?.charAt(0).toUpperCase() ?? '?'}
                  </Text>
                </View>
              )}
            </LinearGradient>

            <Text style={styles.name}>{user?.name ?? 'User'}</Text>
            <Text style={styles.email}>{user?.email ?? ''}</Text>

            <View style={styles.planBadge}>
              <Ionicons name="star" size={12} color={Colors.primary} />
              <Text style={styles.planText}>{user?.plan ?? 'Basic'} Plan</Text>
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

        {/* Account Details */}
        <GlassCard style={styles.infoCard} padding={16}>
          <Text style={styles.sectionTitle}>👤 Driver Information</Text>
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={18} color={Colors.textSecondary} />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Phone</Text>
              <Text style={styles.infoValue}>{user?.phone ?? '—'}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={18} color={Colors.textSecondary} />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Location</Text>
              <Text style={styles.infoValue}>{user?.location ?? 'Not set'}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={18} color={Colors.textSecondary} />
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>{user?.memberSince ?? '—'}</Text>
            </View>
          </View>
        </GlassCard>

        {/* Menu Items */}
        <GlassCard style={styles.menuCard} padding={16}>
          <Text style={styles.sectionTitle}>⚙️ Settings & Support</Text>
          {menuItems.map((item, i) => (
            <React.Fragment key={item.label}>
              <TouchableOpacity style={styles.menuItem} onPress={item.onPress}>
                <View style={styles.menuIconWrap}>
                  <Ionicons name={item.icon as any} size={18} color={Colors.primary} />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
              </TouchableOpacity>
              {i < menuItems.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </GlassCard>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <LinearGradient colors={[Colors.danger + '25', Colors.danger + '10']} style={styles.logoutGrad}>
            <Ionicons name="log-out-outline" size={20} color={Colors.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </LinearGradient>
        </TouchableOpacity>

        <Text style={styles.version}>AeroTwin AI v2.0 · Enterprise Vehicle Edition</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...Typography.h2, color: Colors.textPrimary },
  subtitle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  editHeaderBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 100 },
  profileCard: { marginBottom: 14 },
  profileSection: { alignItems: 'center' },
  avatarRing: {
    width: 88, height: 88, borderRadius: 44,
    padding: 3, marginBottom: 12,
  },
  avatar: { width: '100%', height: '100%', borderRadius: 41 },
  avatarPlaceholder: {
    flex: 1, borderRadius: 41, backgroundColor: Colors.cardDark,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { fontSize: 32, fontWeight: '800', color: Colors.textPrimary },
  name: { ...Typography.h3, color: Colors.textPrimary, marginBottom: 2 },
  email: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 8 },
  planBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: Colors.primary + '20', borderWidth: 1, borderColor: Colors.primary + '40',
    paddingHorizontal: 12, paddingVertical: 4, borderRadius: Radius.full,
  },
  planText: { color: Colors.primary, fontSize: 12, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '500' },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 12 },
  infoCard: { marginBottom: 14 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  infoText: { flex: 1 },
  infoLabel: { ...Typography.tiny, color: Colors.textMuted, marginBottom: 2 },
  infoValue: { ...Typography.bodyBold, color: Colors.textPrimary },
  divider: { height: 1, backgroundColor: Colors.glassBorder, marginVertical: 4 },
  menuCard: { marginBottom: 16 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  menuIconWrap: {
    width: 32, height: 32, borderRadius: Radius.md,
    backgroundColor: Colors.primary + '18', alignItems: 'center', justifyContent: 'center',
  },
  menuLabel: { flex: 1, ...Typography.body, color: Colors.textPrimary, fontWeight: '500' },
  logoutBtn: { borderRadius: Radius.xl, overflow: 'hidden', marginBottom: 16 },
  logoutGrad: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderWidth: 1, borderColor: Colors.danger + '40', borderRadius: Radius.xl,
  },
  logoutText: { color: Colors.danger, fontSize: 16, fontWeight: '700' },
  version: { textAlign: 'center', ...Typography.tiny, color: Colors.textMuted },
});