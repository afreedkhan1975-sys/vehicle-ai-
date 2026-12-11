import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api, { apiService, setSessionExpiredListener } from '../services/api';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  getRememberPreference,
  saveAuthSession,
  updateAccessAndRefreshTokens,
  updateStoredUser,
} from '../utils/secureStorage';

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
  twoFactorEnabled?: boolean;
}

export type LoginResult =
  | { requiresTwoFactor: false }
  | {
      requiresTwoFactor: true;
      challengeToken: string;
      maskedTarget: string;
      devOtp?: string;
    };

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<LoginResult>;
  completeTwoFactorLogin: (params: {
    challengeToken: string;
    code: string;
    rememberMe?: boolean;
  }) => Promise<void>;
  register: (name: string, email: string, phone: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateUser: (updatedData: Partial<AuthUser>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSessionExpiredListener(() => {
      setToken(null);
      setUser(null);
    });
    return () => setSessionExpiredListener(null);
  }, []);

  // ── On app boot: validate saved session (access or refresh token) ───────────
  useEffect(() => {
    (async () => {
      try {
        const savedToken = await getAccessToken();
        const savedRefresh = await getRefreshToken();
        if (savedToken || savedRefresh) {
          // Response interceptor automatically refreshes expired access token using refresh token
          const res = await api.get('/auth/me', { timeout: 8000 });
          const currentToken = await getAccessToken();
          setToken(currentToken || savedToken);
          setUser(res.data);
          await updateStoredUser(res.data);
        }
      } catch {
        await clearAuthSession();
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ── Login (supports enforced 2FA challenge & Remember Me) ───────────────────
  const login = async (email: string, password: string, rememberMe = true): Promise<LoginResult> => {
    setError(null);
    try {
      const res = await api.post('/auth/login', { email, password, rememberMe }, { timeout: 10000 });
      if (res.data?.requiresTwoFactor) {
        return {
          requiresTwoFactor: true,
          challengeToken: res.data.challengeToken,
          maskedTarget: res.data.maskedTarget,
          devOtp: res.data.devOtp,
        };
      }

      const { token: newToken, refreshToken: newRefresh, user: newUser } = res.data;
      await saveAuthSession({
        token: newToken,
        refreshToken: newRefresh,
        user: newUser,
        rememberMe,
      });
      setToken(newToken);
      setUser(newUser);
      return { requiresTwoFactor: false };
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Login failed. Please check your connection.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const completeTwoFactorLogin = async (params: {
    challengeToken: string;
    code: string;
    rememberMe?: boolean;
  }) => {
    setError(null);
    try {
      const data = await apiService.login2fa(params);
      await saveAuthSession({
        token: data.token,
        refreshToken: data.refreshToken,
        user: data.user,
        rememberMe: params.rememberMe !== false,
      });
      setToken(data.token);
      setUser(data.user);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Verification failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  };

  // ── Register ────────────────────────────────────────────────────────────────
  const register = async (name: string, email: string, phone: string, password: string, rememberMe = true) => {
    setError(null);
    try {
      const res = await api.post('/auth/register', { name, email, phone, password, rememberMe }, { timeout: 10000 });
      const { token: newToken, refreshToken: newRefresh, user: newUser } = res.data;
      await saveAuthSession({
        token: newToken,
        refreshToken: newRefresh,
        user: newUser,
        rememberMe,
      });
      setToken(newToken);
      setUser(newUser);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Registration failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  };

  // ── Logout current session ──────────────────────────────────────────────────
  const logout = async () => {
    try {
      const rt = await getRefreshToken();
      if (rt) {
        await api.post('/auth/logout', { refreshToken: rt }).catch(() => {});
      }
    } finally {
      await clearAuthSession();
      setToken(null);
      setUser(null);
    }
  };

  // ── Logout all devices ──────────────────────────────────────────────────────
  const logoutAll = async () => {
    try {
      await apiService.logoutAllSessions();
    } finally {
      await clearAuthSession();
      setToken(null);
      setUser(null);
    }
  };

  // ── Update Profile (persisted to MongoDB + SecureStore) ─────────────────────
  const updateUser = async (updatedData: Partial<AuthUser>) => {
    if (!user) return;
    try {
      const updatedFromServer = await apiService.updateProfile({
        name: updatedData.name,
        phone: updatedData.phone,
        location: updatedData.location,
        avatar: updatedData.avatar,
        twoFactorEnabled: updatedData.twoFactorEnabled,
      });
      setUser(updatedFromServer);
      await updateStoredUser(updatedFromServer);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to update profile on server.';
      throw new Error(msg);
    }
  };

  // ── Change Password (updates server & replaces tokens cleanly) ──────────────
  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      const res = await apiService.changePassword({ currentPassword, newPassword });
      if (res?.token && res?.refreshToken) {
        const rememberMe = await getRememberPreference();
        await updateAccessAndRefreshTokens({
          token: res.token,
          refreshToken: res.refreshToken,
          rememberMe,
        });
        setToken(res.token);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to change password.';
      throw new Error(msg);
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        error,
        login,
        completeTwoFactorLogin,
        register,
        logout,
        logoutAll,
        updateUser,
        changePassword,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export default AuthContext;
