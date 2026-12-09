import React, { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '../lib/api';
import { AuthContext } from './authContextObject';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'viewer';
  avatarUrl?: string;
  agencyId: string;
}

export interface AuthAgency {
  id: string;
  name: string;
  slug: string;
  currency: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  agency: AuthAgency | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Set when the server can't be reached while restoring a session. */
  connectionError: string | null;
  retry: () => void;
  login: (email: string, password: string) => Promise<void>;
  loginWithCode: (code: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  register: (agencyName: string, name: string, email: string, password: string) => Promise<void>;
  updateProfile: (profileData: { name: string; email: string; currentPassword?: string }) => Promise<void>;
  changePassword: (passwords: { currentPassword: string; newPassword: string }) => Promise<void>;
  logout: () => void;
  inviteMember: (userData: { name: string; email: string; password: string; role: string }) => Promise<void>;
  /** Demo shortcuts; only offered in local development. */
  switchDemoUser: (userType: 'jordan' | 'sam') => Promise<void>;
}



// Left over from the old offline mode; removed on load so stale copies of the
// workspace don't linger in the browser.
const LEGACY_KEYS = [
  'creatorops_offline_user_data',
  'creatorops_offline_agency_data',
  'creatorops_agency_data_permanent_v4',
  'creatorops_cloud_sync_code',
  'creatorops_cloud_vault_uuid',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [agency, setAgency] = useState<AuthAgency | null>(null);
  const [token, setToken] = useState<string | null>(() => api.getToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const signOutLocally = useCallback(() => {
    api.setToken(null);
    setUser(null);
    setAgency(null);
    setToken(null);
  }, []);

  const checkAuth = useCallback(async () => {
    setIsLoading(true);
    setConnectionError(null);
    if (!api.getToken()) {
      setIsLoading(false);
      return;
    }
    try {
      const me = await api.getMe();
      setUser(me.user);
      setAgency(me.agency);
    } catch (err) {
      if (err instanceof ApiError) signOutLocally();
      else setConnectionError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [signOutLocally]);

  useEffect(() => {
    LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
    api.setSignedOutHandler(signOutLocally);
    checkAuth();
    return () => api.setSignedOutHandler(null);
  }, [checkAuth, signOutLocally]);

  const applySession = (res: { token: string; user: AuthUser; agency: AuthAgency }) => {
    setUser(res.user);
    setAgency(res.agency);
    setToken(res.token);
    setConnectionError(null);
  };

  // These don't touch isLoading: it would unmount the sign-in form and lose
  // its error message. The form shows its own spinner.
  const login = async (email: string, password: string) => {
    applySession(await api.login(email.trim().toLowerCase(), password));
  };

  const loginWithCode = async (code: string) => {
    applySession(await api.redeemPairingCode(code));
  };

  const resetPassword = async (resetToken: string, password: string) => {
    applySession(await api.resetPassword(resetToken, password));
  };

  const register = async (agencyName: string, name: string, email: string, password: string) => {
    applySession(await api.register(agencyName.trim(), name.trim(), email.trim().toLowerCase(), password));
  };

  const updateProfile = async (profileData: { name: string; email: string; currentPassword?: string }) => {
    const res = await api.updateProfile(profileData);
    setUser(res.user);
    if (res.token) setToken(res.token);
  };

  const changePassword = async (passwords: { currentPassword: string; newPassword: string }) => {
    const res = await api.changePassword(passwords);
    if (res.token) setToken(res.token);
  };

  const inviteMember = async (userData: { name: string; email: string; password: string; role: string }) => {
    await api.inviteUser(userData);
  };

  const switchDemoUser = async (userType: 'jordan' | 'sam') => {
    // Compiled out of production builds, so no demo account details ship.
    if (import.meta.env.MODE !== 'development') return;
    await login(userType === 'jordan' ? 'admin@unseenhours.com' : 'sam@unseenhours.com', 'admin123');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        agency,
        token,
        isAuthenticated: !!user,
        isLoading,
        connectionError,
        retry: checkAuth,
        login,
        loginWithCode,
        resetPassword,
        register,
        updateProfile,
        changePassword,
        logout: signOutLocally,
        inviteMember,
        switchDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
