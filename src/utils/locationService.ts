import { Alert, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from '../services/api';

export type LocationStatus = 'granted' | 'denied' | 'services_disabled' | 'unavailable';

export interface LocationCoords {
  lat: number;
  lon: number;
}

export interface ManualLocation {
  coords: LocationCoords;
  label: string;
}

export interface PlaceSuggestion {
  label: string;
  fullName: string;
  coords: LocationCoords;
  provider?: string;
}

export interface ResolvedLocation {
  status: LocationStatus;
  canAskAgain: boolean;
  coords: LocationCoords | null;
  label: string;
  source: 'manual' | 'gps' | 'last_known' | 'google_api' | 'none';
  accuracyMeters: number | null;
  lowAccuracy: boolean;
  message: string;
}

const MANUAL_LOCATION_KEY = '@aerotwin_manual_location';
const LOCATION_API_KEY_STORAGE = '@aerotwin_location_api_key';

export async function getSavedLocationApiKey(): Promise<string> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return window.localStorage.getItem(LOCATION_API_KEY_STORAGE) || '';
    }
    return (await AsyncStorage.getItem(LOCATION_API_KEY_STORAGE)) || '';
  } catch {
    return '';
  }
}

export async function saveLocationApiKey(apiKey: string): Promise<void> {
  try {
    const clean = apiKey.trim();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (clean) window.localStorage.setItem(LOCATION_API_KEY_STORAGE, clean);
      else window.localStorage.removeItem(LOCATION_API_KEY_STORAGE);
    } else {
      if (clean) await AsyncStorage.setItem(LOCATION_API_KEY_STORAGE, clean);
      else await AsyncStorage.removeItem(LOCATION_API_KEY_STORAGE);
    }
  } catch {}
}

export async function getSavedManualLocation(): Promise<ManualLocation | null> {
  try {
    const raw =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.localStorage.getItem(MANUAL_LOCATION_KEY)
        : await AsyncStorage.getItem(MANUAL_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed?.coords &&
      Number.isFinite(Number(parsed.coords.lat)) &&
      Number.isFinite(Number(parsed.coords.lon)) &&
      typeof parsed.label === 'string'
    ) {
      return {
        coords: { lat: Number(parsed.coords.lat), lon: Number(parsed.coords.lon) },
        label: parsed.label,
      };
    }
  } catch {}
  return null;
}

export async function saveManualLocation(loc: ManualLocation): Promise<void> {
  try {
    const serialized = JSON.stringify(loc);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem(MANUAL_LOCATION_KEY, serialized);
    } else {
      await AsyncStorage.setItem(MANUAL_LOCATION_KEY, serialized);
    }
  } catch {}
}

export async function clearManualLocation(): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.removeItem(MANUAL_LOCATION_KEY);
    } else {
      await AsyncStorage.removeItem(MANUAL_LOCATION_KEY);
    }
  } catch {}
}

export async function reverseGeocodeCoords(lat: number, lon: number): Promise<string> {
  // 1. If a custom Location/Google API key is saved, resolve via backend provider first
  try {
    const key = await getSavedLocationApiKey();
    if (key) {
      const res = await apiService.reverseGeocodeApi(lat, lon, key);
      if (res?.label) return res.label;
    }
  } catch {}

  // 2. Reverse-geocode exact GPS coords using OpenStreetMap Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=16&addressdetails=1`;
    const headers: Record<string, string> = { 'Accept-Language': 'en' };
    if (Platform.OS !== 'web') {
      headers['User-Agent'] = 'AeroTwinAI/2.0';
    }
    const res = await fetch(url, { headers });
    const data = await res.json();
    const addr = data?.address || {};
    const locality =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.village ||
      addr.hamlet ||
      addr.town;
    const city = addr.city || addr.town || addr.county || addr.state_district;
    const state = addr.state;
    const rawParts = [locality, city, state].filter(Boolean) as string[];
    const uniqueParts = rawParts.filter(
      (part, index) => rawParts.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === index
    );
    return uniqueParts.length > 0
      ? uniqueParts.join(', ')
      : (data?.display_name?.split(',').slice(0, 2).join(', ') ?? `${lat.toFixed(4)}, ${lon.toFixed(4)}`);
  } catch {
    return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  }
}

export async function searchPlacesByName(query: string): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  try {
    const key = await getSavedLocationApiKey();
    const list = await apiService.searchLocationApi(q, key || undefined);
    if (Array.isArray(list) && list.length > 0) return list;
  } catch {}

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`;
    const headers: Record<string, string> = { 'Accept-Language': 'en' };
    if (Platform.OS !== 'web') {
      headers['User-Agent'] = 'AeroTwinAI/2.0';
    }
    const res = await fetch(url, { headers });
    const json = await res.json();
    if (!Array.isArray(json)) return [];
    return json
      .filter((item: any) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
      .map((item: any) => {
        const addr = item.address || {};
        const primary =
          addr.suburb || addr.neighbourhood || addr.city || addr.town || addr.village || item.name || item.display_name?.split(',')[0];
        const secondary = addr.city && addr.city !== primary ? addr.city : (addr.state || addr.country || '');
        const label = [primary, secondary].filter(Boolean).join(', ') || item.display_name?.split(',').slice(0, 2).join(', ');
        return {
          label,
          fullName: item.display_name || label,
          coords: { lat: Number(item.lat), lon: Number(item.lon) },
        };
      });
  } catch {
    return [];
  }
}

export async function geolocateWithLocationApi(customKey?: string): Promise<ResolvedLocation> {
  const key = (customKey ?? (await getSavedLocationApiKey())).trim();
  const data = await apiService.geolocateWithApi(key || undefined);
  const coords = data?.coords;
  if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lon))) {
    throw new Error('Location API returned invalid coordinates.');
  }
  const accuracyMeters = data?.accuracyMeters ?? null;
  return {
    status: 'granted',
    canAskAgain: true,
    coords: { lat: Number(coords.lat), lon: Number(coords.lon) },
    label: data.label || `${Number(coords.lat).toFixed(4)}, ${Number(coords.lon).toFixed(4)}`,
    source: 'google_api',
    accuracyMeters,
    lowAccuracy: accuracyMeters != null && accuracyMeters > 25000,
    message: `Google Geolocation API active${accuracyMeters ? ` (±${accuracyMeters} m)` : ''}.`,
  };
}

export async function openAppLocationSettings(): Promise<void> {
  if (Platform.OS === 'web') {
    window.alert(
      'Location Access Instructions\n\n' +
        '1. Click the lock/site-info icon next to localhost:8081 in your browser address bar and set Location to "Allow".\n' +
        '2. On Windows desktops without GPS/Wi-Fi, network positioning can map to your ISP hub — pin your exact city, enter GPS lat/lon, or add a Google Maps Location API Key.\n' +
        '3. Reload or tap Retry GPS.'
    );
    return;
  }

  try {
    await Linking.openSettings();
  } catch {
    Alert.alert('Location Settings', 'Please enable Location Services and app location permission in device Settings.');
  }
}

function getWebPosition(options: PositionOptions): Promise<{ pos?: GeolocationPosition; code?: number; msg?: string }> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ pos }),
      (err) => resolve({ code: err?.code, msg: err?.message }),
      options
    );
  });
}

/**
 * Resolves the user's location strictly via native high-accuracy GPS / Geolocation:
 * 1. Returns pinned city / coordinates if user explicitly saved one (unless `bypassManual: true`).
 * 2. On Web, uses `navigator.geolocation.getCurrentPosition` with `{ enableHighAccuracy: true }`
 *    and reverse-geocodes via OpenStreetMap Nominatim (no IP-based city guessing).
 * 3. On Android/iOS native, uses `expo-location` (`Location.Accuracy.High`).
 */
export async function resolveCurrentLocation(options?: {
  bypassManual?: boolean;
}): Promise<ResolvedLocation> {
  if (!options?.bypassManual) {
    const manual = await getSavedManualLocation();
    if (manual) {
      return {
        status: 'granted',
        canAskAgain: true,
        coords: manual.coords,
        label: manual.label,
        source: 'manual',
        accuracyMeters: 0,
        lowAccuracy: false,
        message: 'Using your pinned city / GPS coordinates.',
      };
    }
  }

  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return {
        status: 'unavailable',
        canAskAgain: false,
        coords: null,
        label: 'Geolocation unavailable',
        source: 'none',
        accuracyMeters: null,
        lowAccuracy: false,
        message: 'Browser Geolocation is not supported in this browser.',
      };
    }

    let browserPermState: string | undefined;
    try {
      const perms = (navigator as any).permissions;
      if (perms?.query) {
        const permStatus = await perms.query({ name: 'geolocation' });
        browserPermState = permStatus?.state;
      }
    } catch {}

    const geoResult = await getWebPosition({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });

    if (geoResult.pos) {
      const coords = {
        lat: geoResult.pos.coords.latitude,
        lon: geoResult.pos.coords.longitude,
      };
      const accuracyMeters = Number.isFinite(geoResult.pos.coords.accuracy)
        ? Math.round(geoResult.pos.coords.accuracy)
        : null;
      const label = await reverseGeocodeCoords(coords.lat, coords.lon);
      const lowAccuracy = accuracyMeters != null && accuracyMeters > 25000;

      return {
        status: 'granted',
        canAskAgain: true,
        coords,
        label,
        source: 'gps',
        accuracyMeters,
        lowAccuracy,
        message: `Live GPS (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)} · ±${accuracyMeters ?? 0} m).`,
      };
    }

    const isDenied = geoResult.code === 1 || browserPermState === 'denied';
    return {
      status: isDenied ? 'denied' : 'unavailable',
      canAskAgain: !isDenied,
      coords: null,
      label: isDenied ? 'Location Blocked · Tap to Set' : 'GPS Unavailable · Tap to Set',
      source: 'none',
      accuracyMeters: null,
      lowAccuracy: false,
      message: isDenied
        ? 'Browser location permission denied. Allow Location in site settings or set your location.'
        : geoResult.msg || 'Could not acquire high-accuracy GPS fix.',
    };
  }

  // Native iOS / Android via expo-location (real satellite/fused GPS)
  try {
    const Location = require('expo-location');

    if (typeof Location.hasServicesEnabledAsync === 'function') {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        return {
          status: 'services_disabled',
          canAskAgain: true,
          coords: null,
          label: 'GPS Off · Tap to Set',
          source: 'none',
          accuracyMeters: null,
          lowAccuracy: false,
          message: 'Device GPS is turned off. Enable Location Services or pin your city.',
        };
      }
    }

    let perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted' && perm.canAskAgain !== false) {
      perm = await Location.requestForegroundPermissionsAsync();
    }

    if (perm.status !== 'granted') {
      return {
        status: 'denied',
        canAskAgain: !!perm.canAskAgain,
        coords: null,
        label: 'Permission Denied · Tap to Set',
        source: 'none',
        accuracyMeters: null,
        lowAccuracy: false,
        message: 'Location permission denied. Enable in Settings or pin your city.',
      };
    }

    let loc: any = null;
    let source: 'gps' | 'last_known' = 'gps';
    try {
      loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    } catch {
      loc = await Location.getLastKnownPositionAsync();
      source = 'last_known';
    }

    if (!loc?.coords) {
      return {
        status: 'unavailable',
        canAskAgain: true,
        coords: null,
        label: 'No GPS Fix · Tap to Set',
        source: 'none',
        accuracyMeters: null,
        lowAccuracy: false,
        message: 'Could not get a GPS fix indoors. Retry GPS or pin your city.',
      };
    }

    const coords = { lat: loc.coords.latitude, lon: loc.coords.longitude };
    const accuracyMeters = Number.isFinite(loc.coords.accuracy) ? Math.round(loc.coords.accuracy) : null;
    const lowAccuracy = accuracyMeters != null && accuracyMeters > 25000;
    const label = await reverseGeocodeCoords(coords.lat, coords.lon);

    return {
      status: 'granted',
      canAskAgain: true,
      coords,
      label,
      source,
      accuracyMeters,
      lowAccuracy,
      message: lowAccuracy
        ? `Low-accuracy fix (±${Math.round((accuracyMeters || 0) / 1000)} km). Tap to pin exact city.`
        : `Live device GPS (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)} · ±${accuracyMeters ?? 0} m).`,
    };
  } catch {
    return {
      status: 'unavailable',
      canAskAgain: true,
      coords: null,
      label: 'Location Error · Tap to Set',
      source: 'none',
      accuracyMeters: null,
      lowAccuracy: false,
      message: 'Failed to read device location.',
    };
  }
}
