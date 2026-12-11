import React, { useState, useMemo } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface CommandItem {
  id: string;
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  screen: string;
  params?: any;
}

interface CommandPaletteModalProps {
  visible: boolean;
  onClose: () => void;
  navigation: any;
  vehicles?: any[];
}

export default function CommandPaletteModal({
  visible,
  onClose,
  navigation,
  vehicles = [],
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');

  const items = useMemo<CommandItem[]>(() => {
    const vehicleCommands: CommandItem[] = vehicles.map((v, idx) => ({
      id: `veh-${v._id || idx}`,
      label: `Open ${v.name || `${v.brand} ${v.model}`}`,
      sub: `Digital Twin · ${v.plateNumber || ''} · ${v.overallHealth ?? 90}% Health`,
      icon: 'car-sport',
      color: '#38BDF8',
      screen: 'DigitalTwin',
      params: { vehicle: v },
    }));

    const moduleCommands: CommandItem[] = [
      { id: 'cmd-scan', label: 'Run AI Diagnostic Scan', sub: 'Acoustic + ECU multi-node scan', icon: 'videocam', color: '#F87171', screen: 'Scan' },
      { id: 'cmd-trip', label: 'AI Trip & Corridor Planner', sub: 'Compute route range & charging stops', icon: 'sparkles', color: '#38BDF8', screen: 'TripPlanner' },
      { id: 'cmd-stations', label: 'EV & Fuel Station Radar', sub: 'Live plug availability & slot booking', icon: 'flash', color: '#10B981', screen: 'StationFinder' },
      { id: 'cmd-twin', label: 'Live Bluetooth OBD-II Twin', sub: 'GATT hardware connect & PID streaming', icon: 'bluetooth', color: '#38BDF8', screen: 'DigitalTwin' },
      { id: 'cmd-chat', label: 'AI Diagnostic Copilot', sub: 'Ask AeroTwin Neural Assistant', icon: 'chatbubbles', color: '#22D3EE', screen: 'AIChat' },
      { id: 'cmd-locker', label: 'Encrypted Document Locker', sub: 'RC, Insurance, PUC & QR certificates', icon: 'document-lock', color: '#818CF8', screen: 'DocumentLocker' },
      { id: 'cmd-maint', label: 'Maintenance & Service Log', sub: 'Track repairs & service intervals', icon: 'construct', color: '#A78BFA', screen: 'Maintenance' },
      { id: 'cmd-analytics', label: 'Telematics & BI Analytics', sub: 'Health trends, efficiency & leaderboard', icon: 'bar-chart', color: '#34D399', screen: 'Analytics' },
      { id: 'cmd-fuel', label: 'Fuel & Energy Cost Calculator', sub: 'Estimate trip cost per km', icon: 'speedometer', color: '#FBBF24', screen: 'FuelCost' },
      { id: 'cmd-weather', label: 'Drive Weather & Route Risk', sub: 'Live thermal & visibility forecast', icon: 'partly-sunny', color: '#60A5FA', screen: 'Weather' },
      { id: 'cmd-history', label: 'Saved Scan History', sub: 'Review past diagnostic reports', icon: 'time', color: '#94A3B8', screen: 'History' },
      { id: 'cmd-garage', label: 'Vehicle Fleet Garage', sub: 'Manage vehicles or register new twin', icon: 'car', color: '#38BDF8', screen: 'Garage' },
      { id: 'cmd-notif', label: 'System Alerts & Notifications', sub: 'View telemetry & expiry warnings', icon: 'notifications', color: '#F59E0B', screen: 'Notifications' },
    ];

    const all = [...vehicleCommands, ...moduleCommands];
    if (!query.trim()) return all;
    const q = query.toLowerCase().trim();
    return all.filter((i) => i.label.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q));
  }, [vehicles, query]);

  const handleSelect = (item: CommandItem) => {
    setQuery('');
    onClose();
    navigation.navigate(item.screen, item.params);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity style={styles.sheet} activeOpacity={1} onPress={() => {}}>
          <View style={styles.searchHeader}>
            <Ionicons name="terminal-outline" size={18} color="#38BDF8" />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Jump to vehicle, module, or diagnostic action…"
              placeholderTextColor="#64748B"
              autoFocus
            />
            <TouchableOpacity onPress={onClose} style={styles.escBadge}>
              <Text style={styles.escText}>ESC</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {items.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Ionicons name="search-outline" size={26} color="#64748B" />
                <Text style={styles.emptyText}>No matching fleet action for "{query}"</Text>
              </View>
            ) : (
              items.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.row}
                  onPress={() => handleSelect(item)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.rowIcon, { backgroundColor: `${item.color}1C`, borderColor: `${item.color}40` }]}>
                    <Ionicons name={item.icon} size={17} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{item.label}</Text>
                    <Text style={styles.rowSub}>{item.sub}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={15} color="#64748B" />
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 17, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '78%',
    backgroundColor: '#0D1526',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.65,
    shadowRadius: 36,
    elevation: 16,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#070C18',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#F8FAFC',
    fontWeight: '600',
    outlineStyle: 'none',
  } as any,
  escBadge: {
    backgroundColor: '#131F36',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  escText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
  },
  list: {
    padding: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 4,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  rowSub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
  },
});
