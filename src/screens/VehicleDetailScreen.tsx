import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Alert, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';
import CircularProgress from '../components/CircularProgress';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';

export default function VehicleDetailScreen({ navigation, route }: any) {
  const vehicle = route?.params?.vehicle || {
    name: 'My Tesla Model 3', brand: 'Tesla', model: 'Model 3', year: 2023,
    fuelType: 'Electric', transmission: 'Automatic', mileage: 18500,
    batteryHealth: 94, brakeHealth: 88, tyreHealth: 78, engineHealth: 97,
    overallHealth: 89, status: 'Ready', plateNumber: 'TN 09 AB 1234',
    rangeKm: 450, insuranceExpiry: '2025-12-31', lastService: '2025-03-15',
    nextService: '2025-09-15',
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0B1220', '#0F1A2E']} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Vehicle Details</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AddVehicle', { vehicle })}>
            <Ionicons name="create-outline" size={22} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroLeft}>
            <Text style={styles.vehicleEmoji}>🚗</Text>
            <View>
              <Text style={styles.vehicleName}>{vehicle.name}</Text>
              <Text style={styles.vehicleSub}>{vehicle.brand} {vehicle.model} · {vehicle.year}</Text>
              <Text style={styles.plateText}>{vehicle.plateNumber}</Text>
            </View>
          </View>
          <CircularProgress value={vehicle.overallHealth} size={80} fontSize={18} label="Health" />
        </View>

        <View style={styles.tagRow}>
          {[
            { icon: '⛽', label: vehicle.fuelType },
            { icon: '⚙️', label: vehicle.transmission },
            { icon: '📍', label: `${vehicle.mileage.toLocaleString()} km` },
            { icon: '🛣️', label: `${vehicle.rangeKm} km range` },
          ].map(({ icon, label }) => (
            <View key={label} style={styles.tag}>
              <Text style={styles.tagText}>{icon} {label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Health Metrics */}
        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>🏥 Health Metrics</Text>
          <View style={styles.healthGrid}>
            {[
              { icon: '⚙️', label: 'Engine', value: vehicle.engineHealth, color: Colors.success },
              { icon: '🔋', label: 'Battery', value: vehicle.batteryHealth, color: Colors.secondary },
              { icon: '🔧', label: 'Brakes', value: vehicle.brakeHealth, color: Colors.primary },
              { icon: '⚫', label: 'Tyres', value: vehicle.tyreHealth, color: Colors.warning },
            ].map(({ icon, label, value, color }) => (
              <View key={label} style={styles.healthCircle}>
                <CircularProgress value={value} size={72} fontSize={14} color={color} showValue />
                <Text style={styles.healthLabel}>{icon} {label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* Service Info */}
        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>🔧 Service Information</Text>
          {[
            { icon: '📅', label: 'Last Service', value: vehicle.lastService, color: Colors.textSecondary },
            { icon: '🗓️', label: 'Next Service', value: vehicle.nextService, color: Colors.warning },
            { icon: '🛡️', label: 'Insurance Expiry', value: vehicle.insuranceExpiry, color: Colors.primary },
          ].map(({ icon, label, value, color }) => (
            <View key={label} style={styles.infoRow}>
              <Text style={styles.infoIcon}>{icon}</Text>
              <Text style={styles.infoLabel}>{label}</Text>
              <Text style={[styles.infoValue, { color }]}>{value}</Text>
            </View>
          ))}
        </GlassCard>

        {/* Quick Actions */}
        <GlassCard style={[styles.section, { marginBottom: 16 }]}>
          <Text style={styles.sectionTitle}>⚡ Quick Actions</Text>
          <View style={styles.actionsRow}>
            {[
              { icon: '🤖', label: 'AI Analyze', screen: 'TripPlanner', color: Colors.primary },
              { icon: '🔮', label: 'Digital Twin', screen: 'DigitalTwin', color: Colors.secondary },
              { icon: '🔧', label: 'Maintenance', screen: 'Maintenance', color: '#8B5CF6' },
            ].map(({ icon, label, screen, color }) => (
              <TouchableOpacity
                key={label}
                style={[styles.actionBtn, { borderColor: color + '33', backgroundColor: color + '11' }]}
                onPress={() => navigation.navigate(screen, { vehicle })}
              >
                <Text style={styles.actionIcon}>{icon}</Text>
                <Text style={[styles.actionLabel, { color }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>

        {/* Trip Readiness */}
        <TouchableOpacity onPress={() => navigation.navigate('TripPlanner', { vehicle })} style={{ marginBottom: 16 }}>
          <LinearGradient colors={[Colors.primary + '22', Colors.primary + '11']} style={styles.readinessBtn}>
            <Text style={styles.readinessIcon}>🛣️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.readinessText}>Check Trip Readiness</Text>
              <Text style={styles.readinessSub}>AI-powered pre-trip analysis</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
          </LinearGradient>
        </TouchableOpacity>

        {/* Delete Vehicle Button */}
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => {
            const vId = vehicle._id || vehicle.id;
            if (!vId) {
              navigation.goBack();
              return;
            }
            const executeDelete = async () => {
              try {
                await apiService.deleteVehicle(vId);
                navigation.goBack();
              } catch (err) {
                if (Platform.OS === 'web') window.alert('Failed to delete vehicle.');
                else Alert.alert('Error', 'Failed to delete vehicle');
              }
            };

            const msg = `Are you sure you want to delete ${vehicle.name}?`;
            if (Platform.OS === 'web') {
              if (window.confirm(`Delete Vehicle\n\n${msg}`)) executeDelete();
            } else {
              Alert.alert('Delete Vehicle', msg, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: executeDelete },
              ]);
            }
          }}
        >
          <Ionicons name="trash-outline" size={20} color={Colors.danger} />
          <Text style={styles.deleteBtnText}>Delete Vehicle</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...Typography.h3, color: Colors.textPrimary },
  heroCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  heroLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  vehicleEmoji: { fontSize: 44 },
  vehicleName: { ...Typography.h3, color: Colors.textPrimary },
  vehicleSub: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  plateText: { ...Typography.tiny, color: Colors.secondary, fontWeight: '700', marginTop: 4 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: Colors.glassLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.glassBorder },
  tagText: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '600' },
  scroll: { paddingHorizontal: 20, paddingTop: 16 },
  section: { marginBottom: 12 },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 14 },
  healthGrid: { flexDirection: 'row', justifyContent: 'space-around' },
  healthCircle: { alignItems: 'center', gap: 8 },
  healthLabel: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '600' },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  infoIcon: { fontSize: 18, width: 28 },
  infoLabel: { flex: 1, ...Typography.body, color: Colors.textSecondary },
  infoValue: { ...Typography.bodyBold },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, alignItems: 'center', padding: 14, borderRadius: Radius.lg, borderWidth: 1 },
  actionIcon: { fontSize: 24, marginBottom: 6 },
  actionLabel: { ...Typography.tiny, fontWeight: '700' },
  readinessBtn: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: Radius.xl, gap: 14, borderWidth: 1, borderColor: Colors.primary + '33' },
  readinessIcon: { fontSize: 28 },
  readinessText: { ...Typography.bodyBold, color: Colors.textPrimary },
  readinessSub: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.lg,
    backgroundColor: Colors.danger + '15',
    borderWidth: 1,
    borderColor: Colors.danger + '40',
    gap: 8,
    marginBottom: 80,
  },
  deleteBtnText: {
    ...Typography.bodyBold,
    color: Colors.danger,
  },
});
