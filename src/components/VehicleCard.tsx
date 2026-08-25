import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Radius, Typography, Shadow } from '../theme';
import HealthBar from './HealthBar';

interface VehicleCardProps {
  vehicle: {
    id: string;
    name: string;
    brand: string;
    model: string;
    year: number;
    fuelType: string;
    mileage: number;
    color: string;
    image: string;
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
  const statusColor = vehicle.status === 'Ready' ? Colors.success : Colors.warning;

  return (
    <View style={[styles.card, Shadow.medium]}>
      <LinearGradient
        colors={[Colors.card, Colors.cardDark]}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.imageWrap}>
            <Text style={styles.emoji}>{vehicle.image}</Text>
          </View>
          <View style={styles.info}>
            <Text style={styles.name}>{vehicle.name}</Text>
            <Text style={styles.sub}>{vehicle.brand} {vehicle.model} · {vehicle.year}</Text>
            <Text style={styles.plate}>{vehicle.plateNumber}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '22', borderColor: statusColor }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>{vehicle.status}</Text>
          </View>
        </View>

        {/* Tags */}
        <View style={styles.tagRow}>
          <View style={styles.tag}><Text style={styles.tagText}>⛽ {vehicle.fuelType}</Text></View>
          <View style={styles.tag}><Text style={styles.tagText}>📍 {vehicle.mileage.toLocaleString()} km</Text></View>
          <View style={[styles.tag, { borderColor: Colors.primary + '44' }]}>
            <Text style={[styles.tagText, { color: Colors.primary }]}>🏥 {vehicle.overallHealth}%</Text>
          </View>
        </View>

        {!compact && (
          <>
            {/* Health bars */}
            <View style={styles.healthSection}>
              <HealthBar label="Engine" value={vehicle.engineHealth} />
              <HealthBar label="Battery" value={vehicle.batteryHealth} />
              <HealthBar label="Brakes" value={vehicle.brakeHealth} />
              <HealthBar label="Tyres" value={vehicle.tyreHealth} />
            </View>
          </>
        )}

        {/* Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.btn, styles.viewBtn]} onPress={onView}>
            <Text style={styles.btnTextPrimary}>👁 View</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={onEdit}>
            <Text style={styles.btnText}>✏️ Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.deleteBtn]} onPress={onDelete}>
            <Text style={styles.btnTextDanger}>🗑 Delete</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    overflow: 'hidden',
  },
  gradient: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  imageWrap: {
    width: 52,
    height: 52,
    backgroundColor: Colors.glassLight,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  emoji: {
    fontSize: 28,
  },
  info: {
    flex: 1,
  },
  name: {
    ...Typography.h4,
    color: Colors.textPrimary,
  },
  sub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  plate: {
    ...Typography.tiny,
    color: Colors.secondary,
    marginTop: 2,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  tag: {
    backgroundColor: Colors.glassLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  tagText: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  healthSection: {
    marginBottom: 14,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.glassLight,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
  },
  viewBtn: {
    backgroundColor: Colors.primary + '15',
    borderColor: Colors.primary + '55',
  },
  deleteBtn: {
    backgroundColor: Colors.danger + '10',
    borderColor: Colors.danger + '33',
  },
  btnText: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  btnTextPrimary: {
    ...Typography.tiny,
    color: Colors.primary,
    fontWeight: '800',
  },
  btnTextDanger: {
    ...Typography.tiny,
    color: Colors.danger,
    fontWeight: '800',
  },
});
