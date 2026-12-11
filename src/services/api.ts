import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  updateAccessAndRefreshTokens,
} from '../utils/secureStorage';

export const getBaseUrl = () => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/$/, '');
  }

  if (Platform.OS !== 'web') {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
      (Constants as any).manifest?.debuggerHost;
    if (typeof hostUri === 'string' && hostUri.length > 0) {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:5000/api`;
      }
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api';
  }
  return 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let onSessionExpiredCallback: (() => void) | null = null;
export function setSessionExpiredListener(cb: (() => void) | null) {
  onSessionExpiredCallback = cb;
}

// Single-flight refresh lock so parallel 401s share one refresh call
let refreshPromise: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return null;
      const res = await axios.post(
        `${getBaseUrl()}/auth/refresh`,
        { refreshToken },
        { timeout: 10000 }
      );
      if (res.data?.token && res.data?.refreshToken) {
        await updateAccessAndRefreshTokens({
          token: res.data.token,
          refreshToken: res.data.refreshToken,
        });
        return res.data.token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

// ─── Request Interceptor: attach Bearer access token ──────────────────────────
api.interceptors.request.use(async (config) => {
  try {
    const token = await getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {}
  return config;
});

// ─── Response Interceptor: auto-refresh on 401 & logout on revocation ────────
const AUTH_SKIP_REFRESH = ['/auth/login', '/auth/login-2fa', '/auth/register', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password'];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = originalRequest?.url || '';

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !AUTH_SKIP_REFRESH.some((path) => url.includes(path))
    ) {
      originalRequest._retry = true;
      const newAccessToken = await performTokenRefresh();
      if (newAccessToken) {
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      }
      await clearAuthSession();
      if (onSessionExpiredCallback) onSessionExpiredCallback();
    }

    return Promise.reject(error);
  }
);

export const apiService = {
  // User Profile, Sessions & Auth
  getUserProfile: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  updateProfile: async (data: {
    name?: string;
    phone?: string;
    location?: string;
    avatar?: string | null;
    twoFactorEnabled?: boolean;
  }) => {
    const res = await api.put('/auth/me', data);
    return res.data;
  },
  changePassword: async (data: { currentPassword: string; newPassword: string }) => {
    const res = await api.post('/auth/change-password', data);
    return res.data;
  },
  login2fa: async (data: { challengeToken: string; code: string; rememberMe?: boolean }) => {
    const res = await api.post('/auth/login-2fa', data);
    return res.data;
  },
  resendLoginOtp: async (challengeToken: string) => {
    const res = await api.post('/auth/resend-login-otp', { challengeToken });
    return res.data;
  },
  sendOtp: async () => {
    const res = await api.post('/auth/send-otp');
    return res.data;
  },
  verifyOtp: async (code: string) => {
    const res = await api.post('/auth/verify-otp', { code });
    return res.data;
  },
  getActiveSessions: async () => {
    const res = await api.get('/auth/sessions');
    return res.data;
  },
  revokeSession: async (sessionId: string) => {
    const res = await api.delete(`/auth/sessions/${sessionId}`);
    return res.data;
  },
  logoutAllSessions: async () => {
    const res = await api.post('/auth/logout-all');
    return res.data;
  },
  forgotPassword: async (email: string) => {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  },
  resetPassword: async (data: { email: string; token: string; newPassword: string }) => {
    const res = await api.post('/auth/reset-password', data);
    return res.data;
  },

  // Vehicles
  getVehicles: async () => {
    const res = await api.get('/vehicles');
    return res.data;
  },
  getVehicle: async (id: string) => {
    const res = await api.get(`/vehicles/${id}`);
    return res.data;
  },
  addVehicle: async (vehicleData: any) => {
    const res = await api.post('/vehicles', vehicleData);
    return res.data;
  },
  updateVehicle: async (id: string, vehicleData: any) => {
    const res = await api.put(`/vehicles/${id}`, vehicleData);
    return res.data;
  },
  deleteVehicle: async (id: string) => {
    const res = await api.delete(`/vehicles/${id}`);
    return res.data;
  },

  // Trips
  getTrips: async () => {
    const res = await api.get('/trips');
    return res.data;
  },
  createTrip: async (tripData: any) => {
    const res = await api.post('/trips', tripData);
    return res.data;
  },
  updateTrip: async (id: string, tripData: any) => {
    const res = await api.put(`/trips/${id}`, tripData);
    return res.data;
  },
  deleteTrip: async (id: string) => {
    const res = await api.delete(`/trips/${id}`);
    return res.data;
  },

  // Maintenance
  getMaintenance: async () => {
    const res = await api.get('/maintenance');
    return res.data;
  },
  createMaintenance: async (itemData: any) => {
    const res = await api.post('/maintenance', itemData);
    return res.data;
  },
  updateMaintenance: async (id: string, itemData: any) => {
    const res = await api.put(`/maintenance/${id}`, itemData);
    return res.data;
  },
  deleteMaintenance: async (id: string) => {
    const res = await api.delete(`/maintenance/${id}`);
    return res.data;
  },

  // AI Trip Analysis
  tripAnalyze: async (from: string, to: string, vehicleId?: string) => {
    const res = await api.post('/trip-analyze', { from, to, vehicleId }, { timeout: 25000 });
    return res.data;
  },

  // AI Vehicle Scans
  getScans: async () => {
    const res = await api.get('/scans');
    return res.data;
  },
  getScan: async (id: string) => {
    const res = await api.get(`/scans/${id}`);
    return res.data;
  },
  createScan: async (scanData: {
    vehicleId?: string;
    vehicleName?: string;
    model?: string;
    year?: number;
    fuelType?: string;
    scanSource?: string;
    obdSnapshot?: {
      engineHealth?: number;
      batteryHealth?: number;
      brakeHealth?: number;
      tyreHealth?: number;
      odometerKm?: number;
    };
    updateVehicleTelemetry?: boolean;
  }) => {
    const res = await api.post('/scans', scanData, { timeout: 25000 });
    return res.data;
  },

  // Notifications
  getNotifications: async () => {
    const res = await api.get('/notifications');
    return res.data;
  },

  // AI Chat (Multi-Turn Persisted)
  getChatHistory: async () => {
    const res = await api.get('/chat/history');
    return res.data;
  },
  clearChatHistory: async () => {
    const res = await api.delete('/chat/history');
    return res.data;
  },
  sendChatMessage: async (message: string) => {
    const res = await api.post('/chat', { message }, { timeout: 25000 });
    return res.data;
  },

  // Digital Vehicle Document Locker
  getDocuments: async () => {
    const res = await api.get('/documents');
    return res.data;
  },
  createDocument: async (docData: any) => {
    const res = await api.post('/documents', docData);
    return res.data;
  },
  deleteDocument: async (id: string) => {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  },

  // Live EV Charging & Fuel Station Radar
  getStations: async (params?: { category?: string; type?: string; search?: string; lat?: number; lon?: number; radiusKm?: number }) => {
    const res = await api.get('/stations', { params });
    return res.data;
  },
  reserveStation: async (stationId: string) => {
    const res = await api.post(`/stations/${stationId}/reserve`);
    return res.data;
  },

  // Location API & GPS Key Engine
  getLocationConfig: async (apiKey?: string) => {
    const res = await api.get('/location/config', {
      headers: apiKey ? { 'X-Location-Api-Key': apiKey } : undefined,
    });
    return res.data;
  },
  getNetworkIpv4Location: async () => {
    const res = await api.get('/location/network-ipv4');
    return res.data;
  },
  reverseGeocodeApi: async (lat: number, lon: number, apiKey?: string) => {
    const res = await api.get('/location/reverse', {
      params: { lat, lon },
      headers: apiKey ? { 'X-Location-Api-Key': apiKey } : undefined,
    });
    return res.data;
  },
  searchLocationApi: async (q: string, apiKey?: string) => {
    const res = await api.get('/location/search', {
      params: { q },
      headers: apiKey ? { 'X-Location-Api-Key': apiKey } : undefined,
    });
    return res.data;
  },
  geolocateWithApi: async (apiKey?: string) => {
    const res = await api.post(
      '/location/geolocate',
      {},
      { headers: apiKey ? { 'X-Location-Api-Key': apiKey } : undefined }
    );
    return res.data;
  },
};

export default api;
