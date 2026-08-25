import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// When running in an emulator:
// - Android emulator maps 10.0.2.2 to the host machine's localhost.
// - iOS simulator / web can use localhost.
const getBaseUrl = () => {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api';
  }
  return 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor: attach Bearer token automatically ───────────────────
api.interceptors.request.use(async (config) => {
  try {
    const token = await AsyncStorage.getItem('auth_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // If AsyncStorage fails, proceed without token
  }
  return config;
});

export const apiService = {
  // User Profile
  getUserProfile: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },

  // Vehicles
  getVehicles: async () => {
    const res = await api.get('/vehicles');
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

  // Maintenance
  getMaintenance: async () => {
    const res = await api.get('/maintenance');
    return res.data;
  },
  createMaintenance: async (itemData: any) => {
    const res = await api.post('/maintenance', itemData);
    return res.data;
  },

  // AI Trip Analysis
  tripAnalyze: async (from: string, to: string, vehicleId?: string) => {
    const res = await api.post('/trip-analyze', { from, to, vehicleId });
    return res.data;
  },

  // AI Chat
  sendChatMessage: async (message: string) => {
    const res = await api.post('/chat', { message });
    return res.data;
  },
};

export default api;
