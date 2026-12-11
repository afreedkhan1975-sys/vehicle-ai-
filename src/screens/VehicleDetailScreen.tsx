import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Platform, Image, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function VehicleDetailScreen({ route, navigation }: any) {
  const safeTop = useSafeTop(8);
  const initialVehicle = route?.params?.vehicle || null;
  const vehicleId = route?.params?.id || initialVehicle?._id || initialVehicle?.id;
  const [fetchedVehicle, setFetchedVehicle] = useState<any>(initialVehicle);
  const [loading, setLoading] = useState(!initialVehicle && !!vehicleId);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          if (vehicleId) {
            const data = await apiService.getVehicle(vehicleId);
            if (active && data) setFetchedVehicle(data);
          } else {
            const list = await apiService.getVehicles();
            if (active && Array.isArray(list) && list.length > 0) setFetchedVehicle(list[0]);
          }
        } catch {
          // Keep initialVehicle if fetch fails
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [vehicleId])
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  const vehicle = fetchedVehicle || initialVehicle;
  if (!vehicle) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Ionicons name="car-sport-outline" size={44} color="#94A3B8" />
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#F8FAFC', marginTop: 10 }}>
          Vehicle Not Found
        </Text>
        <TouchableOpacity
          style={{ marginTop: 14, backgroundColor: '#0284C7', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 }}
          onPress={() => navigation.navigate('Main')}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Return to Fleet</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isReady = vehicle.status === 'Ready';

  const specs = [
    { icon: 'speedometer-outline', label: vehicle.fuelType || 'N/A' },
    { icon: 'options-outline', label: vehicle.transmission || 'Automatic' },
    { icon: 'navigate-outline', label: `${(vehicle.mileage ?? 0).toLocaleString()} km` },
    { icon: 'battery-charging-outline', label: `${vehicle.rangeKm ?? 0} km range` },
  ];

  const healthItems = [
    { icon: 'hardware-chip-outline', label: 'Engine / Motor', value: vehicle.engineHealth ?? 0, color: '#38BDF8' },
    { icon: 'battery-charging-outline', label: 'Battery System', value: vehicle.batteryHealth ?? 0, color: '#6366F1' },
    { icon: 'disc-outline', label: 'Braking System', value: vehicle.brakeHealth ?? 0, color: '#10B981' },
    { icon: 'aperture-outline', label: 'Tyre Condition', value: vehicle.tyreHealth ?? 0, color: '#F59E0B' },
  ];

  const serviceInfo = [
    { icon: 'calendar-outline', label: 'Last Service', value: vehicle.lastService || 'Not recorded', color: '#64748B' },
    { icon: 'time-outline', label: 'Next Service', value: vehicle.nextService || 'Not scheduled', color: '#F59E0B' },
    { icon: 'shield-checkmark-outline', label: 'Insurance Expiry', value: vehicle.insuranceExpiry || 'Not recorded', color: '#38BDF8' },
  ];

  const quickActions = [
    { icon: 'sparkles-outline', label: 'AI Trip Analyze', screen: 'TripPlanner', color: '#38BDF8' },
    { icon: 'videocam-outline', label: 'AI Scan', screen: 'Scan', color: '#F87171' },
    { icon: 'cube-outline', label: 'Live Digital Twin', screen: 'DigitalTwin', color: '#6366F1' },
    { icon: 'document-lock-outline', label: 'Doc Locker', screen: 'DocumentLocker', color: '#10B981' },
    { icon: 'construct-outline', label: 'Service Log', screen: 'Maintenance', color: '#8B5CF6' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{vehicle.name || `${vehicle.brand} ${vehicle.model}`}</Text>
        <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate('AddVehicle', { vehicle })}>
          <Ionicons name="create-outline" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Main Vehicle Hero */}
        <GlassCard style={styles.heroCard} padding={16}>
          <View style={styles.heroImageWrap}>
            <Image
              source={require('../../assets/hero_car_light.jpg')}
              style={styles.heroImg}
              resizeMode="cover"
            />
          </View>
          <View style={styles.heroInfo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.vehicleName}>{vehicle.name || `${vehicle.brand} ${vehicle.model}`}</Text>
              <Text style={styles.vehicleSub}>{vehicle.brand} {vehicle.model} · {vehicle.year}</Text>
              <Text style={styles.vehiclePlate}>{vehicle.plateNumber}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: isReady ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)', borderColor: isReady ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)' }]}>
              <Text style={[styles.statusText, { color: isReady ? '#34D399' : '#FBBF24' }]}>{vehicle.status}</Text>
            </View>
          </View>

          {/* Quick Specs */}
          <View style={styles.specGrid}>
            {specs.map((spec, i) => (
              <View key={i} style={styles.specCell}>
                <Ionicons name={spec.icon as any} size={16} color="#38BDF8" />
                <Text style={styles.specText}>{spec.label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* Diagnostic Health */}
        <GlassCard style={styles.sectionCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#38BDF8" />
            <Text style={styles.sectionTitle}>System Health Metrics</Text>
          </View>

          <View style={styles.healthList}>
            {healthItems.map((item, i) => (
              <View key={i} style={styles.healthRow}>
                <View style={styles.healthMeta}>
                  <Ionicons name={item.icon as any} size={16} color={item.color} style={{ marginRight: 8 }} />
                  <Text style={styles.healthLabel}>{item.label}</Text>
                  <Text style={[styles.healthValue, { color: item.color }]}>{item.value}%</Text>
                </View>
                <HealthBar value={item.value} color={item.color} height={6} />
              </View>
            ))}
          </View>
        </GlassCard>

        {/* Service Info */}
        <GlassCard style={styles.sectionCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="construct-outline" size={18} color="#38BDF8" />
            <Text style={styles.sectionTitle}>Service & Compliance</Text>
          </View>

          {serviceInfo.map((item, i) => (
            <View key={i} style={styles.infoRow}>
              <Ionicons name={item.icon as any} size={16} color={item.color} style={{ marginRight: 10 }} />
              <Text style={styles.infoLabel}>{item.label}</Text>
              <Text style={[styles.infoValue, { color: item.color }]}>{item.value}</Text>
            </View>
          ))}
        </GlassCard>

        {/* Quick Operations */}
        <View style={styles.actionGrid}>
          {quickActions.map((action, i) => (
            <TouchableOpacity
              key={i}
              style={styles.actionBtn}
              onPress={() => navigation.navigate(action.screen, { vehicle })}
              activeOpacity={0.8}
            >
              <Ionicons name={action.icon as any} size={20} color={action.color} />
              <Text style={styles.actionBtnText}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 16 : 45,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
    backgroundColor: '#0D1526',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  heroCard: {
    marginBottom: 14,
  },
  heroImageWrap: {
    height: 180,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  heroInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  vehicleName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  vehicleSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  vehiclePlate: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '700',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#050811',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  specCell: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  specText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  healthList: {
    gap: 12,
  },
  healthRow: {
    gap: 4,
  },
  healthMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  healthLabel: {
    flex: 1,
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  healthValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  infoLabel: {
    flex: 1,
    fontSize: 13,
    color: '#64748B',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#0D1526',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
  },
});
