import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, Alert, RefreshControl, TextInput, Platform
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import VehicleCard from '../components/VehicleCard';
import { apiService } from '../services/api';

export default function GarageScreen({ navigation }: any) {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadVehicles = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await apiService.getVehicles();
      setVehicles(data || []);
    } catch (error) {
      console.error('Failed to load vehicles from API', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles])
  );

  const handleDelete = (vehicle: any) => {
    const vId = vehicle._id || vehicle.id;
    const executeDelete = async () => {
      try {
        await apiService.deleteVehicle(vId);
        loadVehicles();
      } catch (err) {
        if (Platform.OS === 'web') window.alert('Failed to delete vehicle. Please try again.');
        else Alert.alert('Error', 'Failed to delete vehicle. Please try again.');
      }
    };

    const msg = `Are you sure you want to remove "${vehicle.name || vehicle.brand + ' ' + vehicle.model}" from your garage?`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete Vehicle\n\n${msg}`)) executeDelete();
    } else {
      Alert.alert('Delete Vehicle', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: executeDelete },
      ]);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');

  // Dynamic statistics
  const avgHealth = vehicles.length
    ? Math.round(vehicles.reduce((acc, v) => acc + (v.overallHealth || 85), 0) / vehicles.length)
    : 0;
  const totalKm = vehicles.reduce((acc, v) => acc + (v.mileage || 0), 0);
  const formattedKm = totalKm > 1000 ? `${(totalKm / 1000).toFixed(1)}K` : `${totalKm}`;
  const readyCount = vehicles.filter((v) => (v.overallHealth || 85) >= 75).length;

  const filteredVehicles = vehicles.filter((v) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      v.name?.toLowerCase().includes(q) ||
      v.brand?.toLowerCase().includes(q) ||
      v.model?.toLowerCase().includes(q) ||
      v.plateNumber?.toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>My Garage</Text>
            <Text style={styles.subtitle}>{vehicles.length} vehicle{vehicles.length === 1 ? '' : 's'} registered</Text>
          </View>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => navigation.navigate('AddVehicle')}
          >
            <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.addBtnGrad}>
              <Ionicons name="add" size={22} color="#fff" />
              <Text style={styles.addBtnText}>Add</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        {vehicles.length > 0 && (
          <View style={styles.searchBarWrap}>
            <Ionicons name="search" size={18} color={Colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, brand, model, plate…"
              placeholderTextColor={Colors.textMuted}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Stats summary */}
        <View style={styles.statsRow}>
          {[
            { icon: '🏥', label: 'Avg Health', value: `${avgHealth}%`, color: Colors.success },
            { icon: '📍', label: 'Total KM', value: formattedKm, color: Colors.secondary },
            { icon: '✅', label: 'Trip Ready', value: `${readyCount} / ${vehicles.length}`, color: Colors.primary },
          ].map(({ icon, label, value, color }) => (
            <View key={label} style={styles.statItem}>
              <Text style={styles.statIcon}>{icon}</Text>
              <Text style={[styles.statValue, { color }]}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadVehicles(true)} tintColor={Colors.primary} />
          }
        >
          {filteredVehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle._id || vehicle.id}
              vehicle={vehicle}
              onView={() => navigation.navigate('VehicleDetail', { vehicle })}
              onEdit={() => navigation.navigate('AddVehicle', { vehicle })}
              onDelete={() => handleDelete(vehicle)}
            />
          ))}

        {/* Add vehicle CTA */}
        <TouchableOpacity
          style={styles.addCta}
          onPress={() => navigation.navigate('AddVehicle')}
        >
          <View style={styles.addCtaContent}>
            <Text style={styles.addCtaIcon}>➕</Text>
            <Text style={styles.addCtaText}>Add New Vehicle</Text>
            <Text style={styles.addCtaDesc}>Track health & plan smarter trips</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  title: { ...Typography.h1, color: Colors.textPrimary, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2, fontWeight: '500' },
  addBtn: { borderRadius: Radius.lg, overflow: 'hidden' },
  addBtnGrad: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  addBtnText: { color: '#05070F', fontWeight: '800', fontSize: 13 },
  searchBarWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardDark,
    borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 14,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, ...Typography.body, color: Colors.textPrimary, padding: 0 },
  statsRow: { flexDirection: 'row', backgroundColor: 'rgba(13, 20, 38, 0.45)', borderRadius: Radius.xl, padding: 18, justifyContent: 'space-around', borderWidth: 1, borderColor: 'rgba(0, 242, 254, 0.15)' },
  statItem: { alignItems: 'center' },
  statIcon: { fontSize: 22, marginBottom: 4 },
  statValue: { fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  statLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2, fontWeight: '600' },
  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 100 },
  addCta: {
    borderRadius: Radius.xl, borderWidth: 1.5, borderColor: 'rgba(0, 242, 254, 0.25)',
    borderStyle: 'dashed', padding: 28, alignItems: 'center', marginBottom: 20,
    backgroundColor: 'rgba(0, 242, 254, 0.02)',
  },
  addCtaContent: { alignItems: 'center' },
  addCtaIcon: { fontSize: 40, marginBottom: 8 },
  addCtaText: { ...Typography.h3, color: Colors.primary, fontWeight: '700' },
  addCtaDesc: { ...Typography.caption, color: Colors.textSecondary, marginTop: 4, fontWeight: '500' },
});
