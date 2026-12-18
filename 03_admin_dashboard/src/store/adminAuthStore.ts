import { create } from 'zustand';
import type { AuthUser } from '../types';
import { adminApi } from '../services/adminApi';
import { clearAdminToken, getAdminToken, saveAdminToken } from '../services/apiClient';

interface AdminAuthState {
  user: AuthUser | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => Promise<void>;
}

export const useAdminAuthStore = create<AdminAuthState>((set) => ({
  user: null,
  hydrated: false,

  hydrate: async () => {
    const token = getAdminToken();
    if (!token) {
      set({ user: null, hydrated: true });
      return;
    }
    try {
      const user = await adminApi.me();
      set({ user, hydrated: true });
    } catch {
      clearAdminToken();
      set({ user: null, hydrated: true });
    }
  },

  setSession: (token, user) => {
    saveAdminToken(token);
    set({ user, hydrated: true });
  },

  logout: async () => {
    try {
      await adminApi.logout();
    } catch {
      // ignore
    }
    clearAdminToken();
    set({ user: null });
  },
}));
