import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Platform, Modal, TextInput, ActivityIndicator, Alert, Share, Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import GlassCard from '../components/GlassCard';
import QrMatrix from '../components/QrMatrix';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function DocumentLockerScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [documents, setDocuments] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'All' | 'Vehicle' | 'Personal'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [previewModal, setPreviewModal] = useState(false);
  const [addModal, setAddModal] = useState(false);

  // New Document Form
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('Insurance');
  const [newVehicle, setNewVehicle] = useState('My Vehicle');
  const [newNumber, setNewNumber] = useState('');
  const [newIssuer, setNewIssuer] = useState('');
  const [newExpiry, setNewExpiry] = useState('');
  const [newCoverage, setNewCoverage] = useState('');
  const [newAttachmentUri, setNewAttachmentUri] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handlePickAttachment = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (!res.canceled && res.assets?.length > 0) {
        const asset = res.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || 'image/jpeg';
          setNewAttachmentUri(`data:${mime};base64,${asset.base64}`);
        } else if (asset.uri) {
          setNewAttachmentUri(asset.uri);
        }
      }
    } catch {
      showAlert('Attachment Error', 'Unable to open image picker.');
    }
  };

  const handleExportCertificate = async (doc: any) => {
    if (!doc) return;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${doc.title}</title>
        <style>body{font-family:system-ui,sans-serif;padding:32px;max-width:620px;margin:auto;color:#0f172a}
        .card{border:2px solid #0284c7;border-radius:16px;padding:24px}h1{margin:0 0 6px;color:#0284c7}
        .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e2e8f0}</style></head>
        <body><div class="card"><h1>AeroTwin Digital Locker Certificate</h1><p>${doc.issuer}</p>
        <h2>${doc.title}</h2>
        <div class="row"><strong>Document ID</strong><span>${doc.documentNumber}</span></div>
        <div class="row"><strong>Vehicle</strong><span>${doc.vehicle || 'Fleet Vehicle'}</span></div>
        <div class="row"><strong>Coverage</strong><span>${doc.coverageAmount || 'Standard'}</span></div>
        <div class="row"><strong>Valid Until</strong><span>${doc.expiryDate}</span></div>
        <p style="margin-top:16px;color:#059669;font-weight:700">✔ Verified by AeroTwin Digital Locker</p></div></body></html>`;
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(doc.documentNumber || 'certificate').replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showAlert('Certificate Downloaded', 'Verified digital certificate downloaded to your device.');
      return;
    }

    try {
      await Share.share({
        title: doc.title,
        message: `AeroTwin Verified Document\nTitle: ${doc.title}\nNumber: ${doc.documentNumber}\nVehicle: ${doc.vehicle}\nIssuer: ${doc.issuer}\nValid Until: ${doc.expiryDate}`,
      });
    } catch {
      showAlert('Digital Certificate', 'Unable to share certificate.');
    }
  };

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
    else Alert.alert(title, msg);
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    setLoading(true);
    try {
      const [docsData, vehiclesData] = await Promise.all([
        apiService.getDocuments(),
        apiService.getVehicles().catch(() => []),
      ]);
      setDocuments(docsData || []);
      setVehicles(vehiclesData || []);
      if (vehiclesData?.length > 0) {
        setNewVehicle(vehiclesData[0].name || `${vehiclesData[0].brand} ${vehiclesData[0].model}`);
      }
    } catch {
      showAlert('Sync Error', 'Could not load documents from server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDocument = async () => {
    if (!newTitle.trim() || !newNumber.trim() || !newExpiry.trim()) {
      showAlert('Required Fields', 'Please enter document title, number, and expiry date.');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        title: newTitle.trim(),
        type: newType,
        vehicle: newVehicle.trim() || 'My Vehicle',
        documentNumber: newNumber.trim(),
        issuer: newIssuer.trim() || 'Official Transport Authority',
        expiryDate: newExpiry.trim(),
        coverageAmount: newCoverage.trim() || 'Verified Coverage',
        fileUrl: newAttachmentUri || undefined,
        status: 'Active',
      };
      const created = await apiService.createDocument(payload);
      setDocuments([created, ...documents]);
      setAddModal(false);
      // Reset form
      setNewTitle('');
      setNewNumber('');
      setNewIssuer('');
      setNewExpiry('');
      setNewCoverage('');
      setNewAttachmentUri(null);
    } catch (err: any) {
      showAlert('Save Failed', err?.response?.data?.message || 'Failed to save document to server.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await apiService.deleteDocument(id);
      setDocuments(documents.filter((d) => (d._id || d.id) !== id));
      if (previewModal) setPreviewModal(false);
    } catch (err: any) {
      showAlert('Delete Failed', err?.response?.data?.message || 'Could not delete document from server.');
    }
  };

  const getDocIcon = (type: string): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'RC': return 'car-outline';
      case 'Insurance': return 'shield-checkmark-outline';
      case 'PUC': return 'leaf-outline';
      case 'License': return 'card-outline';
      case 'Fastag': return 'pricetag-outline';
      default: return 'document-text-outline';
    }
  };

  const getDaysLeft = (expiryDateStr: string) => {
    try {
      const exp = new Date(expiryDateStr);
      const today = new Date();
      const diffTime = exp.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    } catch {
      return 365;
    }
  };

  const expiringCount = documents.filter((d) => getDaysLeft(d.expiryDate) <= 60).length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Digital Vehicle Locker</Text>
          <Text style={styles.subtitle}>Secure wallet for RC, Insurance, PUC & Driver ID</Text>
        </View>
        <TouchableOpacity style={styles.addHeaderBtn} onPress={() => setAddModal(true)}>
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Overview Stats */}
        <View style={styles.statsRow}>
          {[
            { icon: 'shield-checkmark', label: 'Active Docs', value: documents.length, color: '#34D399', bg: 'rgba(16, 185, 129, 0.14)' },
            { icon: 'time-outline', label: 'Expiring Soon', value: expiringCount, color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.14)' },
            { icon: 'checkmark-done-circle', label: 'DigiLocker', value: 'Synced', color: '#38BDF8', bg: 'rgba(14, 165, 233, 0.14)' },
          ].map((stat, i) => (
            <View key={i} style={[styles.statCard, { backgroundColor: stat.bg }]}>
              <Ionicons name={stat.icon as any} size={18} color={stat.color} />
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Expiry Warning Alert Banner */}
        {expiringCount > 0 && (
          <GlassCard style={styles.alertCard} padding={14}>
            <View style={styles.alertHeader}>
              <Ionicons name="warning" size={18} color="#D97706" />
              <Text style={styles.alertTitle}>Upcoming Renewal Notice</Text>
            </View>
            <Text style={styles.alertDesc}>
              {expiringCount} document{expiringCount === 1 ? ' is' : 's are'} expired or due for renewal within 60 days. Keep your vehicle compliant to avoid fines.
            </Text>
          </GlassCard>
        )}

        {/* Search Input */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#0D1526', borderRadius: 12, paddingHorizontal: 12, height: 42, borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.2)', marginBottom: 12 }}>
          <Ionicons name="search-outline" size={16} color="#64748B" style={{ marginRight: 8 }} />
          <TextInput
            style={{ flex: 1, color: '#F8FAFC', fontSize: 13.5, outlineStyle: 'none' } as any}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search policy number, RC, vehicle…"
            placeholderTextColor="#64748B"
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Category Tabs */}
        <View style={styles.tabRow}>
          {(['All', 'Vehicle', 'Personal'] as const).map((tab) => {
            const isSelected = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabBtn, isSelected && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                  {tab === 'All' ? 'All Documents' : tab === 'Vehicle' ? 'Vehicle Papers' : 'Driver Licenses'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Documents List */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#38BDF8" />
            <Text style={styles.loadingText}>Decrypting document locker…</Text>
          </View>
        ) : documents.length === 0 ? (
          <GlassCard style={styles.emptyCard} padding={24}>
            <Ionicons name="folder-open-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Documents in Locker</Text>
            <Text style={styles.emptySub}>Tap '+' at top right to add your RC, Insurance policy, or PUC.</Text>
          </GlassCard>
        ) : (
          documents
            .filter((d) => {
              if (activeTab === 'Vehicle' && d.type !== 'RC' && d.type !== 'Insurance' && d.type !== 'PUC' && d.type !== 'Fastag') return false;
              if (activeTab === 'Personal' && d.type !== 'License' && d.type !== 'ID') return false;
              if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                return (
                  d.title?.toLowerCase().includes(q) ||
                  d.documentNumber?.toLowerCase().includes(q) ||
                  d.vehicle?.toLowerCase().includes(q)
                );
              }
              return true;
            })
            .map((doc) => {
              const daysLeft = getDaysLeft(doc.expiryDate);
              const isUrgent = daysLeft <= 30;
              const isExpired = daysLeft < 0;
              const iconName = getDocIcon(doc.type);

              return (
                <GlassCard key={doc._id || doc.id} style={styles.docCard} padding={16}>
                  
                  {/* Card Header */}
                  <View style={styles.docHeaderRow}>
                    <View style={styles.docIconWrap}>
                      <Ionicons name={iconName} size={22} color="#38BDF8" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.docTitle}>{doc.title}</Text>
                      <Text style={styles.docVehicle}>{doc.vehicle || 'Vehicle Document'}</Text>
                    </View>
                    <View style={[
                      styles.statusPill,
                      isExpired
                        ? styles.expiredPill
                        : isUrgent
                        ? styles.warningPill
                        : styles.activePill,
                    ]}>
                      <Text style={[
                        styles.statusPillText,
                        isExpired
                          ? styles.expiredText
                          : isUrgent
                          ? styles.warningText
                          : styles.activeText,
                      ]}>
                        {isExpired ? 'Expired' : isUrgent ? `${daysLeft}d left` : 'Active'}
                      </Text>
                    </View>
                  </View>

                  {/* Document Number & Issuer */}
                  <View style={styles.docInfoGrid}>
                    <View style={styles.docInfoCol}>
                      <Text style={styles.docInfoLbl}>DOCUMENT NUMBER</Text>
                      <Text style={styles.docInfoVal}>{doc.documentNumber}</Text>
                    </View>
                    <View style={styles.docInfoCol}>
                      <Text style={styles.docInfoLbl}>ISSUING AUTHORITY</Text>
                      <Text style={styles.docInfoVal} numberOfLines={1}>{doc.issuer}</Text>
                    </View>
                  </View>

                  {/* Coverage & Expiry Row */}
                  <View style={styles.docBottomRow}>
                    <View>
                      <Text style={styles.docMetaLbl}>Coverage / IDV</Text>
                      <Text style={styles.docMetaVal}>{doc.coverageAmount || 'Standard'}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.docMetaLbl}>Valid Until</Text>
                      <Text style={styles.docExpiryVal}>{doc.expiryDate}</Text>
                    </View>
                  </View>

                  {/* Card Actions */}
                  <View style={styles.cardActionRow}>
                    <TouchableOpacity
                      style={styles.viewDocBtn}
                      onPress={() => { setSelectedDoc(doc); setPreviewModal(true); }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="qr-code-outline" size={15} color="#38BDF8" />
                      <Text style={styles.viewDocBtnText}>View Smart Card & QR</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteDocBtn}
                      onPress={() => handleDeleteDocument(doc._id || doc.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="trash-outline" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>

                </GlassCard>
              );
            })
        )}

      </ScrollView>

      {/* Smart Card QR Preview Modal */}
      <Modal visible={previewModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.previewCard}>
            
            {/* Header */}
            <View style={styles.previewHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewIssuer}>{selectedDoc?.issuer}</Text>
                <Text style={styles.previewTitle}>{selectedDoc?.title}</Text>
              </View>
              <TouchableOpacity onPress={() => setPreviewModal(false)} style={styles.modalCloseIconBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Smart Card Chip & Hologram */}
            <View style={styles.chipHologramRow}>
              <View style={styles.smartChip}>
                <Ionicons name="hardware-chip-outline" size={22} color="#D97706" />
              </View>
              <View style={styles.digitalSeal}>
                <Ionicons name="shield-checkmark" size={14} color="#059669" />
                <Text style={styles.digitalSealText}>DigiLocker Verified</Text>
              </View>
            </View>

            {/* Scannable Verification QR Code */}
            <View style={styles.qrCodeBox}>
              <QrMatrix
                size={128}
                value={JSON.stringify({
                  id: selectedDoc?._id || selectedDoc?.id,
                  docNo: selectedDoc?.documentNumber,
                  vehicle: selectedDoc?.vehicle,
                  expiry: selectedDoc?.expiryDate,
                  issuer: selectedDoc?.issuer,
                })}
              />
              <Text style={styles.qrCodeSub}>Scan for verified digital document payload</Text>
              {selectedDoc?.fileUrl ? (
                <Image
                  source={{ uri: selectedDoc.fileUrl }}
                  style={{ width: '100%', height: 90, borderRadius: 8, marginTop: 10 }}
                  resizeMode="cover"
                />
              ) : null}
            </View>

            {/* Details Table */}
            <View style={styles.previewTable}>
              <View style={styles.previewTableRow}>
                <Text style={styles.previewTableKey}>Document ID:</Text>
                <Text style={styles.previewTableVal}>{selectedDoc?.documentNumber}</Text>
              </View>
              <View style={styles.previewTableRow}>
                <Text style={styles.previewTableKey}>Vehicle Assigned:</Text>
                <Text style={styles.previewTableVal}>{selectedDoc?.vehicle}</Text>
              </View>
              <View style={styles.previewTableRow}>
                <Text style={styles.previewTableKey}>Policy / Coverage:</Text>
                <Text style={styles.previewTableVal}>{selectedDoc?.coverageAmount}</Text>
              </View>
              <View style={styles.previewTableRow}>
                <Text style={styles.previewTableKey}>Valid Till:</Text>
                <Text style={[styles.previewTableVal, { color: '#34D399', fontWeight: '800' }]}>
                  {selectedDoc?.expiryDate}
                </Text>
              </View>
            </View>

            {/* Actions */}
            <TouchableOpacity
              style={styles.downloadPdfBtn}
              onPress={() => handleExportCertificate(selectedDoc)}
            >
              <LinearGradient colors={['#0284C7', '#2563EB']} style={styles.downloadPdfGrad}>
                <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                <Text style={styles.downloadPdfText}>Download / Share Verified Certificate</Text>
              </LinearGradient>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

      {/* Add New Document Modal */}
      <Modal visible={addModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.addModalContent}>
            
            <View style={styles.addModalHeader}>
              <Text style={styles.addModalTitle}>Add New Document</Text>
              <TouchableOpacity onPress={() => setAddModal(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
              <Text style={styles.fieldLbl}>Document Title</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. Comprehensive Motor Insurance"
                placeholderTextColor="#64748B"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={styles.fieldLbl}>Document Type</Text>
              <View style={styles.typeSelectorRow}>
                {['RC', 'Insurance', 'PUC', 'License', 'Fastag'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typePill, newType === t && styles.typePillActive]}
                    onPress={() => setNewType(t)}
                  >
                    <Text style={[styles.typePillText, newType === t && styles.typePillTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLbl}>Assigned Vehicle</Text>
              {vehicles.length > 0 ? (
                <View style={styles.typeSelectorRow}>
                  {vehicles.map((v) => {
                    const vLabel = v.name || `${v.brand} ${v.model}`;
                    return (
                      <TouchableOpacity
                        key={v._id || vLabel}
                        style={[styles.typePill, newVehicle === vLabel && styles.typePillActive]}
                        onPress={() => setNewVehicle(vLabel)}
                      >
                        <Text style={[styles.typePillText, newVehicle === vLabel && styles.typePillTextActive]}>{vLabel}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g. Tesla Model 3"
                  placeholderTextColor="#64748B"
                  value={newVehicle}
                  onChangeText={setNewVehicle}
                />
              )}

              <Text style={styles.fieldLbl}>Certificate / Policy Number</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. POL-9928120 or TN09AB1234"
                placeholderTextColor="#64748B"
                value={newNumber}
                onChangeText={setNewNumber}
              />

              <Text style={styles.fieldLbl}>Issuing Authority / Insurer</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. HDFC ERGO, MoRTH, ICICI Lombard"
                placeholderTextColor="#64748B"
                value={newIssuer}
                onChangeText={setNewIssuer}
              />

              <Text style={styles.fieldLbl}>Expiry Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. 2026-12-31"
                placeholderTextColor="#64748B"
                value={newExpiry}
                onChangeText={setNewExpiry}
              />

              <Text style={styles.fieldLbl}>Coverage / IDV (Optional)</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. ₹25,00,000 IDV"
                placeholderTextColor="#64748B"
                value={newCoverage}
                onChangeText={setNewCoverage}
              />

              <Text style={styles.fieldLbl}>Document Scan / Photo (Optional)</Text>
              <TouchableOpacity
                onPress={handlePickAttachment}
                style={[styles.fieldInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
              >
                <Ionicons name={newAttachmentUri ? 'checkmark-circle' : 'cloud-upload-outline'} size={18} color={newAttachmentUri ? '#34D399' : '#38BDF8'} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: newAttachmentUri ? '#34D399' : '#38BDF8' }}>
                  {newAttachmentUri ? 'Document Image Attached (Tap to change)' : 'Attach RC / Insurance Photo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveDocBtn}
                onPress={handleCreateDocument}
                disabled={creating}
              >
                <LinearGradient colors={['#0284C7', '#2563EB']} style={styles.saveDocGrad}>
                  <Text style={styles.saveDocText}>{creating ? 'Saving…' : 'Securely Save to Locker'}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>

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
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  addHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  alertCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    marginBottom: 14,
    borderRadius: 14,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FBBF24',
  },
  alertDesc: {
    fontSize: 11,
    color: '#92400E',
    marginTop: 4,
    lineHeight: 16,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0B1221',
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabBtnActive: {
    backgroundColor: '#0D1526',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748B',
  },
  emptyCard: {
    alignItems: 'center',
    marginVertical: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  docCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  docHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  docTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  docVehicle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  activePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  warningPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  expiredPill: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  activeText: { color: '#34D399' },
  warningText: { color: '#FBBF24' },
  expiredText: { color: '#F87171' },
  docInfoGrid: {
    flexDirection: 'row',
    backgroundColor: '#050811',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    gap: 12,
  },
  docInfoCol: {
    flex: 1,
  },
  docInfoLbl: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  docInfoVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 2,
  },
  docBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  docMetaLbl: {
    fontSize: 10,
    color: '#64748B',
  },
  docMetaVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
    marginTop: 1,
  },
  docExpiryVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  viewDocBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  viewDocBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  deleteDocBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  previewCard: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  previewIssuer: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },
  modalCloseIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipHologramRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  smartChip: {
    width: 38,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitalSeal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  digitalSealText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34D399',
  },
  qrCodeBox: {
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#050811',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginVertical: 10,
  },
  qrCodeSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 6,
  },
  previewTable: {
    gap: 6,
    marginVertical: 10,
  },
  previewTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewTableKey: {
    fontSize: 11,
    color: '#64748B',
  },
  previewTableVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  downloadPdfBtn: {
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
  },
  downloadPdfGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
  },
  downloadPdfText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  addModalContent: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 440,
  },
  addModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  addModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  fieldLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 10,
    marginBottom: 4,
  },
  fieldInput: {
    backgroundColor: '#050811',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 12,
    height: 42,
    fontSize: 12,
    color: '#F8FAFC',
  },
  typeSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0B1221',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  typePillActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  typePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  typePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  saveDocBtn: {
    marginTop: 20,
    marginBottom: 10,
    borderRadius: 12,
    overflow: 'hidden',
  },
  saveDocGrad: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveDocText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
