import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';

const TYPE_CONFIG: Record<string, { color: string; bg: string }> = {
  warning: { color: Colors.warning, bg: Colors.warning + '20' },
  info: { color: Colors.secondary, bg: Colors.secondary + '20' },
  success: { color: Colors.success, bg: Colors.success + '20' },
  danger: { color: Colors.danger, bg: Colors.danger + '20' },
};

export default function NotificationsScreen({ navigation }: any) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const vehicles = await apiService.getVehicles();
        const list: any[] = [];

        if (vehicles.length > 0) {
          vehicles.forEach((v: any) => {
            if (v.overallHealth < 75 || v.brakeHealth < 75) {
              list.push({
                id: `warn-${v._id}`,
                type: 'danger',
                icon: '⚠️',
                title: `${v.name} Diagnostic Alert`,
                message: `Component health is at ${v.overallHealth}%. Immediate service recommended.`,
                time: 'Just now',
                read: false,
              });
            }
            if (v.insuranceExpiry) {
              list.push({
                id: `ins-${v._id}`,
                type: 'warning',
                icon: '🛡️',
                title: 'Insurance Renewal',
                message: `Insurance for ${v.name} (${v.plateNumber || 'Reg'}) expires on ${v.insuranceExpiry}.`,
                time: 'Today',
                read: false,
              });
            }
          });
        }

        // Add system notifications
        list.push(
          {
            id: 'sys-1',
            type: 'info',
            icon: '🤖',
            title: 'AeroTwin AI Diagnostic Sync',
            message: 'All telemetry telemetry links updated with MongoDB backend live state.',
            time: '1h ago',
            read: true,
          },
          {
            id: 'sys-2',
            type: 'success',
            icon: '✅',
            title: 'Vehicle Fleet Operational',
            message: `${vehicles.length} vehicle(s) connected to live digital twin engine.`,
            time: '2h ago',
            read: true,
          }
        );

        setNotifications(list);
      } catch {
        setNotifications([
          {
            id: 'sys-1',
            type: 'info',
            icon: '🤖',
            title: 'AeroTwin AI Active',
            message: 'System active. Add vehicles in your garage to receive live health alerts.',
            time: 'Just now',
            read: false,
          },
        ]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
        <TouchableOpacity onPress={handleMarkAllRead}>
          <Text style={styles.markAll}>Mark all read</Text>
        </TouchableOpacity>
      </LinearGradient>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.categoryLabel}>
            <Text style={styles.categoryText}>
              {unreadCount > 0 ? `New · ${unreadCount} unread` : 'All caught up'}
            </Text>
          </View>

          {notifications.map((notif) => {
            const cfg = TYPE_CONFIG[notif.type] || TYPE_CONFIG.info;
            return (
              <GlassCard key={notif.id} style={[styles.notifCard, !notif.read ? styles.unread : undefined]} padding={14}>
                <View style={styles.notifRow}>
                  <View style={[styles.iconWrap, { backgroundColor: cfg.bg }]}>
                    <Text style={styles.icon}>{notif.icon}</Text>
                  </View>
                  <View style={styles.content}>
                    <View style={styles.titleRow}>
                      <Text style={styles.notifTitle}>{notif.title}</Text>
                      {!notif.read && <View style={styles.unreadDot} />}
                    </View>
                    <Text style={styles.message}>{notif.message}</Text>
                    <Text style={styles.time}>{notif.time}</Text>
                  </View>
                </View>
              </GlassCard>
            );
          })}

          <View style={styles.footer}>
            <Text style={styles.footerText}>You're all caught up! 🎉</Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  markAll: { ...Typography.captionBold, color: Colors.primary },
  scroll: { paddingHorizontal: 20, paddingBottom: 100 },
  categoryLabel: { marginBottom: 12, marginTop: 4 },
  categoryText: { ...Typography.captionBold, color: Colors.textSecondary },
  notifCard: { marginBottom: 10 },
  unread: { borderColor: Colors.primary + '33' },
  notifRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20 },
  content: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  notifTitle: { ...Typography.bodyBold, color: Colors.textPrimary, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  message: { ...Typography.caption, color: Colors.textSecondary, lineHeight: 18, marginBottom: 4 },
  time: { ...Typography.tiny, color: Colors.textMuted },
  footer: { alignItems: 'center', marginTop: 20, marginBottom: 20 },
  footerText: { ...Typography.caption, color: Colors.textMuted },
});
