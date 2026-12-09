import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { AppLanguage, AppNotification, FarmerProfile, UserAccount, UserRole } from '../types/soilcare.ts';

interface AuthContextValue {
  user: UserAccount | null;
  farmerProfile: FarmerProfile | null;
  notifications: AppNotification[];
  language: AppLanguage;
  loading: boolean;
  authToken: string | null;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  loginWithGoogle: (requestedRole?: 'farmer' | 'lab_admin') => Promise<UserAccount | null>;
  loginWithCredentials: (email: string, password: string) => Promise<UserAccount>;
  registerAccount: (payload: Record<string, unknown>) => Promise<UserAccount>;
  loginDemoAccount: (demoRole: UserRole) => Promise<UserAccount>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Store auth token strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [language, setLanguageState] = useState<AppLanguage>('en');
  const [loading, setLoading] = useState<boolean>(true);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [authToken]
  );

  const loadNotificationsWithToken = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch {
      // Ignore silent background notification poll failure
    }
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          setAuthToken(idToken);
          const res = await fetch('/api/auth/session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({}),
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
            setFarmerProfile(data.farmerProfile || null);
            if (data.user?.language === 'kn') setLanguageState('kn');
            await loadNotificationsWithToken(idToken);
          }
        } catch (err) {
          console.error('Firebase session sync failed:', err);
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, [loadNotificationsWithToken]);

  const refreshProfile = useCallback(async () => {
    if (!authToken) return;
    const res = await apiFetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      setFarmerProfile(data.farmerProfile || null);
    }
  }, [apiFetch, authToken]);

  const refreshNotifications = useCallback(async () => {
    if (!authToken) return;
    await loadNotificationsWithToken(authToken);
  }, [authToken, loadNotificationsWithToken]);

  const loginWithGoogle = useCallback(
    async (requestedRole?: 'farmer' | 'lab_admin') => {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken);
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fullName: cred.user.displayName || undefined,
          role: requestedRole,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to sync Google account.');
      }
      const data = await res.json();
      setUser(data.user);
      setFarmerProfile(data.farmerProfile || null);
      await loadNotificationsWithToken(idToken);
      return data.user as UserAccount;
    },
    [loadNotificationsWithToken]
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign in failed.');
      setAuthToken(data.token);
      setUser(data.user);
      setFarmerProfile(data.farmerProfile || null);
      await loadNotificationsWithToken(data.token);
      return data.user as UserAccount;
    },
    [loadNotificationsWithToken]
  );

  const registerAccount = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setAuthToken(data.token);
      setUser(data.user);
      setFarmerProfile(data.farmerProfile || null);
      await loadNotificationsWithToken(data.token);
      return data.user as UserAccount;
    },
    [loadNotificationsWithToken]
  );

  const loginDemoAccount = useCallback(
    async (demoRole: UserRole) => {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Demo login failed.');
      setAuthToken(data.token);
      setUser(data.user);
      setFarmerProfile(data.farmerProfile || null);
      await loadNotificationsWithToken(data.token);
      return data.user as UserAccount;
    },
    [loadNotificationsWithToken]
  );

  const logout = useCallback(async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore firebase signout error if signed in via local session
    }
    setAuthToken(null);
    setUser(null);
    setFarmerProfile(null);
    setNotifications([]);
  }, []);

  const setLanguage = useCallback(
    async (lang: AppLanguage) => {
      setLanguageState(lang);
      if (authToken) {
        await apiFetch('/api/auth/language', {
          method: 'PATCH',
          body: JSON.stringify({ language: lang }),
        });
      }
    },
    [apiFetch, authToken]
  );

  const markNotificationRead = useCallback(
    async (id: number) => {
      if (!authToken) return;
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    },
    [apiFetch, authToken]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!authToken) return;
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, [apiFetch, authToken]);

  return (
    <AuthContext.Provider
      value={{
        user,
        farmerProfile,
        notifications,
        language,
        loading,
        authToken,
        setLanguage,
        loginWithGoogle,
        loginWithCredentials,
        registerAccount,
        loginDemoAccount,
        logout,
        refreshProfile,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
