import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Platform } from 'react-native';

// ─── Base URL (same logic as api.ts) ──────────────────────────────────────────
const BASE_URL = Platform.OS === 'android'
  ? 'http://10.0.2.2:5000/api'
  : 'http://localhost:5000/api';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone: string;
  plan: string;
  memberSince: string;
  totalTrips: number;
  totalKm: number;
  co2Saved: string;
  avatar: string | null;
  location: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updatedData: Partial<AuthUser>) => Promise<void>;
  clearError: () => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── On app boot: check saved token ──────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const savedToken = await AsyncStorage.getItem('auth_token');
        if (savedToken) {
          // Validate token with the server
          const res = await axios.get(`${BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${savedToken}` },
            timeout: 8000,
          });
          setToken(savedToken);
          setUser(res.data);
        }
      } catch {
        // Token invalid or expired — clear it
        await AsyncStorage.removeItem('auth_token');
        await AsyncStorage.removeItem('auth_user');
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ── Login ────────────────────────────────────────────────────────────────────
  const login = async (email: string, password: string) => {
    setError(null);
    try {
      const res = await axios.post(`${BASE_URL}/auth/login`, { email, password }, { timeout: 10000 });
      const { token: newToken, user: newUser } = res.data;
      await AsyncStorage.setItem('auth_token', newToken);
      await AsyncStorage.setItem('auth_user', JSON.stringify(newUser));
      setToken(newToken);
      setUser(newUser);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Login failed. Please check your connection.';
      setError(msg);
      throw new Error(msg);
    }
  };

  // ── Register ─────────────────────────────────────────────────────────────────
  const register = async (name: string, email: string, phone: string, password: string) => {
    setError(null);
    try {
      const res = await axios.post(`${BASE_URL}/auth/register`, { name, email, phone, password }, { timeout: 10000 });
      const { token: newToken, user: newUser } = res.data;
      await AsyncStorage.setItem('auth_token', newToken);
      await AsyncStorage.setItem('auth_user', JSON.stringify(newUser));
      setToken(newToken);
      setUser(newUser);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Registration failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  };

  // ── Logout ───────────────────────────────────────────────────────────────────
  const logout = async () => {
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('auth_user');
    setToken(null);
    setUser(null);
  };

  const updateUser = async (updatedData: Partial<AuthUser>) => {
    if (!user) return;
    const merged = { ...user, ...updatedData };
    setUser(merged);
    await AsyncStorage.setItem('auth_user', JSON.stringify(merged));
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider value={{ user, token, isLoading, error, login, register, logout, updateUser, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export default AuthContext;
