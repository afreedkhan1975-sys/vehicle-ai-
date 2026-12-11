import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import {
  PlaceSuggestion,
  ResolvedLocation,
  clearManualLocation,
  geolocateWithLocationApi,
  getSavedLocationApiKey,
  openAppLocationSettings,
  resolveCurrentLocation,
  reverseGeocodeCoords,
  saveLocationApiKey,
  saveManualLocation,
  searchPlacesByName,
} from '../utils/locationService';

interface Props {
  visible: boolean;
  currentLocation?: ResolvedLocation | null;
  onClose: () => void;
  onResolved: (loc: ResolvedLocation) => void;
}

export default function LocationPickerModal({
  visible,
  currentLocation,
  onClose,
  onResolved,
}: Props) {
  const [query, setQuery] = useState('');
  const [gpsCoordInput, setGpsCoordInput] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [serverProvider, setServerProvider] = useState('OpenStreetMap Nominatim + GPS');
  const [hasGoogleKey, setHasGoogleKey] = useState(false);

  const [searching, setSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [savingApiKey, setSavingApiKey] = useState(false);
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!visible) return;
    setErrorMsg('');
    setInfoMsg('');
    (async () => {
      const savedKey = await getSavedLocationApiKey();
      setApiKeyInput(savedKey);
      try {
        const cfg = await apiService.getLocationConfig(savedKey || undefined);
        if (cfg?.activeProvider) setServerProvider(cfg.activeProvider);
        setHasGoogleKey(!!cfg?.googleMapsConfigured);
      } catch {}
    })();
  }, [visible]);

  const handleSearch = async (text: string) => {
    setQuery(text);
    setErrorMsg('');
    setInfoMsg('');
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const places = await searchPlacesByName(text);
      setResults(places);
      if (places.length === 0) {
        setErrorMsg('No matching places found. Try a city or area name.');
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSelectPlace = async (place: PlaceSuggestion) => {
    await saveManualLocation({ coords: place.coords, label: place.label });
    onResolved({
      status: 'granted',
      canAskAgain: true,
      coords: place.coords,
      label: place.label,
      source: 'manual',
      accuracyMeters: 0,
      lowAccuracy: false,
      message: `Pinned to ${place.label} (${place.coords.lat.toFixed(4)}, ${place.coords.lon.toFixed(4)}).`,
    });
    setQuery('');
    setResults([]);
    onClose();
  };

  const handlePinGpsCoords = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const parts = gpsCoordInput
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length !== 2) {
      setErrorMsg('Enter GPS coordinates as "latitude, longitude" (e.g. 13.0827, 80.2707).');
      return;
    }
    const lat = Number(parts[0]);
    const lon = Number(parts[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setErrorMsg('Invalid latitude/longitude values.');
      return;
    }
    setDetectingGps(true);
    try {
      const label = await reverseGeocodeCoords(lat, lon);
      await saveManualLocation({ coords: { lat, lon }, label });
      onResolved({
        status: 'granted',
        canAskAgain: true,
        coords: { lat, lon },
        label,
        source: 'manual',
        accuracyMeters: 0,
        lowAccuracy: false,
        message: `GPS pinned to ${label} (${lat.toFixed(4)}, ${lon.toFixed(4)}).`,
      });
      setGpsCoordInput('');
      onClose();
    } finally {
      setDetectingGps(false);
    }
  };

  const handleUseLiveGps = async () => {
    setDetectingGps(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await clearManualLocation();
      const loc = await resolveCurrentLocation({ bypassManual: true });
      if (!loc.coords) {
        setErrorMsg(loc.message);
      } else {
        onResolved(loc);
        onClose();
      }
    } finally {
      setDetectingGps(false);
    }
  };

  const handleSaveApiKeyAndGeolocate = async () => {
    setSavingApiKey(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await saveLocationApiKey(apiKeyInput);
      const cfg = await apiService.getLocationConfig(apiKeyInput.trim() || undefined);
      setServerProvider(cfg?.activeProvider || 'OpenStreetMap Nominatim + GPS');
      setHasGoogleKey(!!cfg?.googleMapsConfigured);

      if (cfg?.googleMapsConfigured) {
        await clearManualLocation();
        const apiLoc = await geolocateWithLocationApi(apiKeyInput.trim());
        onResolved(apiLoc);
        onClose();
      } else {
        setInfoMsg(
          apiKeyInput.trim()
            ? `Saved Location API key (${cfg?.activeProvider || 'Configured'}). Search or refresh GPS below.`
            : 'Cleared saved key. Using OpenStreetMap + Device GPS.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || 'Unable to verify Location API key.');
    } finally {
      setSavingApiKey(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.iconBox}>
              <Ionicons name="location" size={18} color="#38BDF8" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.title}>Location API & GPS Control</Text>
              <Text style={styles.sub}>Engine: {serverProvider}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ maxHeight: 490 }}>
            {currentLocation && (
              <View
                style={[
                  styles.statusBox,
                  (currentLocation.lowAccuracy || currentLocation.status !== 'granted') && styles.statusBoxWarn,
                ]}
              >
                <Text style={styles.statusLabel}>Current: {currentLocation.label}</Text>
                <Text style={styles.statusMeta}>
                  {currentLocation.coords
                    ? `GPS: ${currentLocation.coords.lat.toFixed(4)}, ${currentLocation.coords.lon.toFixed(4)} · `
                    : ''}
                  {currentLocation.message}
                </Text>
              </View>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.gpsBtn}
                onPress={handleUseLiveGps}
                disabled={detectingGps || savingApiKey}
              >
                {detectingGps ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="locate" size={15} color="#FFFFFF" />
                    <Text style={styles.gpsBtnText}>Use Live GPS</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.settingsBtn} onPress={() => openAppLocationSettings()}>
                <Ionicons name="settings-outline" size={15} color="#38BDF8" />
                <Text style={styles.settingsBtnText}>Browser / OS GPS</Text>
              </TouchableOpacity>
            </View>

            {/* Search City / Area */}
            <Text style={styles.inputLabel}>Search City / Area (fixes wrong Windows desktop location):</Text>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={16} color="#64748B" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.input}
                value={query}
                onChangeText={handleSearch}
                placeholder="Type your city, area, or pincode…"
                placeholderTextColor="#64748B"
                autoCorrect={false}
              />
              {searching && <ActivityIndicator size="small" color="#38BDF8" />}
            </View>

            {results.length > 0 && (
              <View style={styles.resultsBox}>
                {results.map((item, idx) => (
                  <TouchableOpacity
                    key={`${item.coords.lat}-${item.coords.lon}-${idx}`}
                    style={styles.resultRow}
                    onPress={() => handleSelectPlace(item)}
                  >
                    <Ionicons name="pin-outline" size={16} color="#38BDF8" style={{ marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultTitle}>{item.label}</Text>
                      <Text style={styles.resultSub} numberOfLines={2}>{item.fullName}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={15} color="#94A3B8" />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Direct GPS Coordinates Input */}
            <Text style={styles.inputLabel}>Or Enter Exact GPS Coordinates (lat, lon):</Text>
            <View style={styles.inlineActionRow}>
              <TextInput
                style={[styles.inlineInput, { flex: 1 }]}
                value={gpsCoordInput}
                onChangeText={setGpsCoordInput}
                placeholder="e.g. 17.3850, 78.4867"
                placeholderTextColor="#64748B"
                autoCorrect={false}
              />
              <TouchableOpacity style={styles.inlineBtn} onPress={handlePinGpsCoords} disabled={detectingGps}>
                <Text style={styles.inlineBtnText}>Pin GPS</Text>
              </TouchableOpacity>
            </View>

            {/* Optional Location API Key (Google Maps AIza... / Geoapify) */}
            <Text style={styles.inputLabel}>
              Location API Key (Google Maps AIza… or Geoapify — or set in backend/.env):
            </Text>
            <View style={styles.inlineActionRow}>
              <TextInput
                style={[styles.inlineInput, { flex: 1 }]}
                value={apiKeyInput}
                onChangeText={setApiKeyInput}
                placeholder={hasGoogleKey ? 'Server key active (override optional)' : 'Paste Google Maps / Geoapify API key'}
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={[styles.inlineBtn, { backgroundColor: '#0F172A' }]}
                onPress={handleSaveApiKeyAndGeolocate}
                disabled={savingApiKey}
              >
                <Text style={styles.inlineBtnText}>
                  {savingApiKey ? 'Checking…' : apiKeyInput.trim() || hasGoogleKey ? 'Apply & Locate' : 'Save Key'}
                </Text>
              </TouchableOpacity>
            </View>

            {!!errorMsg && <Text style={styles.errText}>{errorMsg}</Text>}
            {!!infoMsg && <Text style={styles.infoText}>{infoMsg}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#0D1526',
    borderRadius: 18,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconBox: {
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
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  sub: {
    fontSize: 11,
    color: '#38BDF8',
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBox: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  statusBoxWarn: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  statusMeta: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  gpsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0284C7',
    borderRadius: 10,
    paddingVertical: 10,
  },
  gpsBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  settingsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    borderRadius: 10,
    paddingVertical: 10,
  },
  settingsBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 10,
    marginBottom: 6,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#F8FAFC',
  },
  resultsBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 10,
    backgroundColor: '#0D1526',
  },
  inlineActionRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inlineInput: {
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 12,
    color: '#F8FAFC',
  },
  inlineBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 10,
    height: 40,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  errText: {
    fontSize: 11,
    color: '#F87171',
    marginTop: 8,
    fontWeight: '600',
  },
  infoText: {
    fontSize: 11,
    color: '#34D399',
    marginTop: 8,
    fontWeight: '600',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  resultTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  resultSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
});
