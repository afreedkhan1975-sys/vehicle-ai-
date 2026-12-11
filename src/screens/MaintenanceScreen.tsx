import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, Modal, TextInput, Platform, Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

const getDefaultDueDate = () => new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

export default function MaintenanceScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<any[]>([]);

  // Modal State for New Maintenance
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedVehicleName, setSelectedVehicleName] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(getDefaultDueDate);
  const [estimatedCost, setEstimatedCost] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [m, v] = await Promise.all([
        apiService.getMaintenance(),
        apiService.getVehicles(),
      ]);
      setItems(m || []);
      setVehicles(v || []);
      if (v.length > 0) setSelectedVehicleName((prev) => prev || v[0].name || `${v[0].brand} ${v[0].model}`);
    } catch (err) {
      console.error('Maintenance fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleCreate = async () => {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await apiService.createMaintenance({
        title: title.trim(),
        vehicle: selectedVehicleName || 'Fleet Vehicle',
        priority,
        estimatedCost: estimatedCost.trim() ? `₹${estimatedCost.replace(/[^0-9]/g, '')}` : '₹2,500',
        status: 'Pending',
        dueDate: dueDate.trim() || getDefaultDueDate(),
        type: 'Routine',
      });
      setTitle('');
      setEstimatedCost('');
      setDueDate(getDefaultDueDate());
      setModalVisible(false);
      loadData();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to log service item.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkDone = async (item: any) => {
    const id = item._id || item.id;
    if (!id) return;
    try {
      await apiService.updateMaintenance(id, { status: 'Completed' });
      loadData();
    } catch {
      if (Platform.OS === 'web') window.alert('Could not update maintenance status.');
      else Alert.alert('Error', 'Could not update maintenance status.');
    }
  };

  const handleDeleteItem = async (item: any) => {
    const id = item._id || item.id;
    if (!id) return;
    try {
      await apiService.deleteMaintenance(id);
      setItems((prev) => prev.filter((x) => (x._id || x.id) !== id));
    } catch {
      if (Platform.OS === 'web') window.alert('Could not delete maintenance item.');
      else Alert.alert('Error', 'Could not delete maintenance item.');
    }
  };

  const highPriority = items.filter((i) => i.priority === 'High' && i.status !== 'Completed');
  const routine = items.filter((i) => i.priority !== 'High' && i.status !== 'Completed');
  const completed = items.filter((i) => i.status === 'Completed');

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Service & Maintenance</Text>
          <Text style={styles.subtitle}>{items.length} active service items logged</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Log Service</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Priority Alerts */}
          {highPriority.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>High Priority Service Alerts</Text>
              {highPriority.map((item, idx) => (
                <GlassCard key={idx} style={styles.alertCard} padding={16}>
                  <View style={styles.itemHeader}>
                    <View style={styles.alertIconWrap}>
                      <Ionicons name="warning-outline" size={18} color="#F87171" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{item.title || item.type}</Text>
                      <Text style={styles.itemSub}>{item.vehicle} · Due {item.dueDate}</Text>
                    </View>
                    <Text style={styles.itemCost}>{item.cost || `₹${item.estimatedCost}`}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity onPress={() => handleMarkDone(item)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: 'rgba(16, 185, 129, 0.14)', borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#34D399' }}>Mark Done</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeleteItem(item)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#0D1526', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#F87171' }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              ))}
            </View>
          )}

          {/* Routine Maintenance List */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Scheduled Maintenance</Text>
            {routine.length > 0 ? (
              routine.map((item, idx) => (
                <GlassCard key={item._id || idx} style={styles.itemCard} padding={16}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemIconWrap}>
                      <Ionicons name="construct-outline" size={18} color="#38BDF8" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{item.title || item.type}</Text>
                      <Text style={styles.itemSub}>{item.vehicle} · Due {item.dueDate}</Text>
                    </View>
                    <Text style={styles.itemCost}>{item.cost || `₹${item.estimatedCost}`}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity onPress={() => handleMarkDone(item)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: 'rgba(16, 185, 129, 0.14)', borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#34D399' }}>Mark Done</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeleteItem(item)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: 'rgba(239, 68, 68, 0.14)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#F87171' }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              ))
            ) : (
              <GlassCard style={styles.emptyCard} padding={20}>
                <Text style={styles.emptyText}>No routine maintenance scheduled.</Text>
              </GlassCard>
            )}
          </View>

          {completed.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Completed Service History</Text>
              {completed.map((item, idx) => (
                <GlassCard key={item._id || idx} style={styles.itemCard} padding={14}>
                  <View style={styles.itemHeader}>
                    <View style={[styles.itemIconWrap, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                      <Ionicons name="checkmark-done" size={18} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{item.title || item.type}</Text>
                      <Text style={styles.itemSub}>{item.vehicle} · Completed</Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteItem(item)}>
                      <Ionicons name="trash-outline" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal for adding service */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Log Maintenance Requirement</Text>

            <Text style={styles.fieldLabel}>Service Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Brake Pad Replacement"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.fieldLabel}>Vehicle</Text>
            {vehicles.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {vehicles.map((v) => {
                  const vLabel = v.name || `${v.brand} ${v.model}`;
                  const active = selectedVehicleName === vLabel;
                  return (
                    <TouchableOpacity
                      key={v._id || vLabel}
                      onPress={() => setSelectedVehicleName(vLabel)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 16,
                        marginRight: 8,
                        backgroundColor: active ? '#0284C7' : '#F1F5F9',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#475569' }}>{vLabel}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            <Text style={styles.fieldLabel}>Priority</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['High', 'Medium', 'Low'].map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPriority(p)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    alignItems: 'center',
                    borderRadius: 8,
                    backgroundColor: priority === p ? '#0284C7' : '#F1F5F9',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: priority === p ? '#FFFFFF' : '#475569' }}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Due Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.fieldLabel}>Estimated Cost (₹)</Text>
            <TextInput
              style={styles.input}
              value={estimatedCost}
              onChangeText={setEstimatedCost}
              placeholder="e.g. 3500"
              placeholderTextColor="#64748B"
              keyboardType="numeric"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate} disabled={submitting}>
                <Text style={styles.saveBtnText}>{submitting ? 'Saving...' : 'Log Service'}</Text>
              </TouchableOpacity>
            </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 20 : 45,
    paddingBottom: 14,
    backgroundColor: '#0D1526',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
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
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  alertCard: {
    marginBottom: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  alertIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  itemCard: {
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  itemSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  itemCost: {
    fontSize: 14,
    fontWeight: '800',
    color: '#38BDF8',
  },
  emptyCard: {
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 20,
    maxWidth: 440,
    alignSelf: 'center',
    width: '100%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#050811',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 14,
    fontSize: 14,
    outlineStyle: 'none',
  } as any,
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#0284C7',
  },
  saveBtnText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
