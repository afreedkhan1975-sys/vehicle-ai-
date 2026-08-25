import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl, Alert, Platform
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';

const FILTERS = ['All', 'High', 'Medium', 'Low'];

export default function MaintenanceScreen({ navigation }: any) {
  const [filter, setFilter] = useState('All');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMaintenance = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await apiService.getMaintenance();
      setItems(data || []);
    } catch (err) {
      console.error('Failed to load maintenance:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMaintenance();
    }, [loadMaintenance])
  );

  const filtered =
    filter === 'All'
      ? items
      : items.filter((m) => m.priority === filter);

  const getPriorityColor = (priority: string) => {
    if (priority === 'High') return Colors.danger;
    if (priority === 'Medium') return Colors.warning;
    return Colors.success;
  };

  const totalCost = items.reduce(
    (acc, m) => acc + (m.estimatedCost || 0),
    0
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const handleAddMaintenance = () => {
    const saveRecord = async (typeStr: string, costStr: string) => {
      const type = typeStr.trim();
      const cost = parseInt(costStr || '1500', 10) || 1500;
      const vehicles = await apiService.getVehicles().catch(() => []);
      const vName = vehicles.length > 0 ? vehicles[0].name : 'Primary Vehicle';
      try {
        setLoading(true);
        await apiService.createMaintenance({
          type,
          vehicle: vName,
          priority: cost > 3000 ? 'High' : 'Medium',
          status: 'Pending',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          estimatedCost: cost,
          notes: 'Logged via AeroTwin AI maintenance dashboard.',
          icon: type.toLowerCase().includes('oil') ? '🛢️' : type.toLowerCase().includes('brake') ? '🔧' : '⚙️',
        });
        loadMaintenance();
        if (Platform.OS === 'web') window.alert('Success: Maintenance record logged successfully!');
        else Alert.alert('Success', 'Maintenance record logged successfully!');
      } catch (err: any) {
        if (Platform.OS === 'web') window.alert(`Error: ${err?.message || 'Failed to log maintenance.'}`);
        else Alert.alert('Error', err?.message || 'Failed to log maintenance.');
        setLoading(false);
      }
    };

    if (Platform.OS === 'web') {
      const type = window.prompt('Log New Maintenance:\nEnter Service Type (e.g. Brake Service, Oil Change, Tyre Rotation):', 'Brake Service');
      if (type && type.trim()) {
        const costStr = window.prompt(`Enter Estimated Cost (in ₹) for "${type.trim()}":`, '2500');
        if (costStr !== null) saveRecord(type, costStr);
      }
    } else {
      Alert.prompt(
        'Log New Maintenance',
        'Enter Service Type (e.g. Brake Service, Oil Change, Tyre Rotation):',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Next: Cost & Priority',
            onPress: (type?: string) => {
              if (!type || !type.trim()) return;
              Alert.prompt(
                'Maintenance Details',
                `Enter Estimated Cost (in ₹) for "${type.trim()}":`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Save Log',
                    onPress: (costStr?: string) => saveRecord(type, costStr || '2500'),
                  },
                ],
                'plain-text',
                '2500'
              );
            },
          },
        ],
        'plain-text',
        'Brake Service'
      );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>🔧 Maintenance</Text>
            <Text style={styles.subtitle}>{items.length} items pending</Text>
          </View>
          <TouchableOpacity style={styles.addLogBtn} onPress={handleAddMaintenance}>
            <Ionicons name="add" size={20} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Cost summary */}
        <View style={styles.costCard}>
          <View style={styles.costItem}>
            <Text style={styles.costIcon}>🔴</Text>
            <Text style={[styles.costCount, { color: Colors.danger }]}>
              {items.filter((m) => m.priority === 'High').length}
            </Text>
            <Text style={styles.costLabel}>High Priority</Text>
          </View>
          <View style={styles.costDivider} />
          <View style={styles.costItem}>
            <Text style={styles.costIcon}>🟡</Text>
            <Text style={[styles.costCount, { color: Colors.warning }]}>
              {items.filter((m) => m.priority === 'Medium').length}
            </Text>
            <Text style={styles.costLabel}>Medium</Text>
          </View>
          <View style={styles.costDivider} />
          <View style={styles.costItem}>
            <Text style={styles.costIcon}>💰</Text>
            <Text style={[styles.costCount, { color: Colors.primary }]}>
              ₹{totalCost.toLocaleString()}
            </Text>
            <Text style={styles.costLabel}>Est. Cost</Text>
          </View>
        </View>

        {/* Filter tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterPill, filter === f && styles.filterPillActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {filtered.map((item) => {
          const color = getPriorityColor(item.priority);
          return (
            <GlassCard key={item._id || item.id} style={styles.card} padding={16}>
              <View style={styles.cardTop}>
                <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>
                  <Text style={styles.icon}>{item.icon || '🔧'}</Text>
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.type}>{item.type}</Text>
                  <Text style={styles.vehicle}>{item.vehicle}</Text>
                  <Text style={styles.dueDate}>📅 Due: {item.dueDate}</Text>
                </View>
                <View style={styles.cardRight}>
                  <View style={[styles.priorityBadge, { backgroundColor: color + '20', borderColor: color }]}>
                    <Text style={[styles.priorityText, { color }]}>{item.priority}</Text>
                  </View>
                  <Text style={styles.cost}>₹{item.estimatedCost?.toLocaleString()}</Text>
                </View>
              </View>

              {(item as any).notes ? (
                <View style={styles.notesRow}>
                  <Ionicons name="information-circle-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.notes}> {(item as any).notes}</Text>
                </View>
              ) : null}

              <TouchableOpacity style={[styles.actionBtn, { borderColor: color + '44' }]}>
                <LinearGradient colors={[color + '22', color + '11']} style={styles.actionBtnGrad}>
                  <Text style={[styles.actionBtnText, { color }]}>📅 Schedule Service</Text>
                </LinearGradient>
              </TouchableOpacity>
            </GlassCard>
          );
        })}

        {filtered.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>✅</Text>
            <Text style={styles.emptyTitle}>All Clear!</Text>
            <Text style={styles.emptySubtitle}>No {filter} priority items pending.</Text>
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingTop: 54, paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  addLogBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.primary + '22', borderWidth: 1, borderColor: Colors.primary + '55', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  subtitle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  costCard: {
    flexDirection: 'row', backgroundColor: Colors.card, borderRadius: Radius.xl,
    padding: 16, borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'space-around', marginBottom: 14,
  },
  costItem: { alignItems: 'center' },
  costIcon: { fontSize: 18, marginBottom: 4 },
  costCount: { fontSize: 18, fontWeight: '800' },
  costLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  costDivider: { width: 1, backgroundColor: Colors.glassBorder },
  filterScroll: { flexGrow: 0 },
  filterPill: {
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: Radius.full,
    borderWidth: 1, borderColor: Colors.glassBorder,
    backgroundColor: Colors.cardDark, marginRight: 8,
  },
  filterPillActive: { backgroundColor: Colors.primary + '22', borderColor: Colors.primary },
  filterText: { ...Typography.caption, color: Colors.textSecondary, fontWeight: '600' },
  filterTextActive: { color: Colors.primary, fontWeight: '700' },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 100 },
  card: { marginBottom: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  iconWrap: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24 },
  cardInfo: { flex: 1 },
  type: { ...Typography.bodyBold, color: Colors.textPrimary },
  vehicle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  dueDate: { ...Typography.tiny, color: Colors.textMuted, marginTop: 4 },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  priorityBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
  priorityText: { fontSize: 11, fontWeight: '700' },
  cost: { ...Typography.bodyBold, color: Colors.primary },
  notesRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  notes: { ...Typography.tiny, color: Colors.textMuted, flex: 1 },
  actionBtn: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1 },
  actionBtnGrad: { paddingVertical: 10, alignItems: 'center' },
  actionBtnText: { fontSize: 13, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { ...Typography.h3, color: Colors.textPrimary },
  emptySubtitle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 6 },
});
