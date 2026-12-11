import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import HealthBar from './HealthBar';

interface VehicleCardProps {
  vehicle: {
    id?: string;
    _id?: string;
    name: string;
    brand: string;
    model: string;
    year: number;
    fuelType: string;
    mileage: number;
    color?: string;
    batteryHealth: number;
    brakeHealth: number;
    tyreHealth: number;
    engineHealth: number;
    overallHealth: number;
    status: string;
    plateNumber: string;
  };
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  compact?: boolean;
}

export default function VehicleCard({ vehicle, onView, onEdit, onDelete, compact = false }: VehicleCardProps) {
  const isReady = vehicle.status === 'Ready';
  const statusColor = isReady ? '#10B981' : '#F59E0B';
  const overall = vehicle.overallHealth ?? 90;

  return (
    <View style={styles.card}>
      <View pointerEvents="none" style={styles.topSheen} />
      {/* Header */}
      <View style={styles.header}>
        <LinearGradient
          colors={['rgba(14, 165, 233, 0.22)', 'rgba(99, 102, 241, 0.14)']}
          style={styles.imageWrap}
        >
          <Ionicons name="car-sport-outline" size={23} color="#38BDF8" />
        </LinearGradient>
        <View style={styles.info}>
          <Text style={styles.name}>{vehicle.name || `${vehicle.brand} ${vehicle.model}`}</Text>
          <Text style={styles.sub}>{vehicle.brand} {vehicle.model} · {vehicle.year}</Text>
          <Text style={styles.plate}>{vehicle.plateNumber}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: isReady ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
              borderColor: isReady ? 'rgba(16, 185, 129, 0.38)' : 'rgba(245, 158, 11, 0.38)',
            },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>{vehicle.status}</Text>
        </View>
      </View>

      {/* Telemetry Tags */}
      <View style={styles.tagRow}>
        <View style={styles.tag}>
          <Ionicons name="flash-outline" size={13} color="#38BDF8" />
          <Text style={styles.tagText}>{vehicle.fuelType}</Text>
        </View>
        <View style={styles.tag}>
          <Ionicons name="speedometer-outline" size={13} color="#818CF8" />
          <Text style={styles.tagText}>{(vehicle.mileage || 0).toLocaleString()} km</Text>
        </View>
        <View
          style={[
            styles.tag,
            {
              backgroundColor: overall >= 80 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              borderColor: overall >= 80 ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)',
            },
          ]}
        >
          <Ionicons name="shield-checkmark-outline" size={13} color={overall >= 80 ? '#34D399' : '#FBBF24'} />
          <Text style={[styles.tagText, { color: overall >= 80 ? '#34D399' : '#FBBF24', fontWeight: '700' }]}>
            {overall}% Health
          </Text>
        </View>
      </View>

      {!compact && (
        <View style={styles.healthSection}>
          <HealthBar label="Engine / Drive" value={vehicle.engineHealth || 90} color="#38BDF8" />
          <HealthBar label="Battery Pack" value={vehicle.batteryHealth || 92} color="#818CF8" />
          <HealthBar label="Brakes & Regen" value={vehicle.brakeHealth || 85} color="#10B981" />
          <HealthBar label="Tyres & TPMS" value={vehicle.tyreHealth || 80} color="#A78BFA" />
        </View>
      )}

      {/* Action Controls */}
      <View style={styles.btnRow}>
        <TouchableOpacity style={[styles.btn, styles.viewBtn]} onPress={onView} activeOpacity={0.85}>
          <Ionicons name="pulse-outline" size={15} color="#38BDF8" />
          <Text style={styles.btnTextPrimary}>View Twin</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btn} onPress={onEdit} activeOpacity={0.85}>
          <Ionicons name="create-outline" size={15} color="#CBD5E1" />
          <Text style={styles.btnText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.deleteBtn]} onPress={onDelete} activeOpacity={0.85}>
          <Ionicons name="trash-outline" size={15} color="#F87171" />
          <Text style={styles.btnTextDanger}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 1,
    backgroundColor: 'rgba(56, 189, 248, 0.25)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  imageWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.2,
  },
  sub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  plate: {
    fontSize: 11,
    color: '#38BDF8',
    marginTop: 3,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  tagText: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  healthSection: {
    marginBottom: 14,
    gap: 4,
    backgroundColor: 'rgba(5, 8, 17, 0.5)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.1)',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  viewBtn: {
    backgroundColor: 'rgba(14, 165, 233, 0.15)',
    borderColor: 'rgba(56, 189, 248, 0.42)',
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  btnText: {
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  btnTextPrimary: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '700',
  },
  btnTextDanger: {
    fontSize: 12,
    color: '#F87171',
    fontWeight: '700',
  },
});
