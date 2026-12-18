import { create } from 'zustand';
import type { AuthUser } from '@/types';
import { clearAuthToken, getAuthToken, saveAuthToken } from '@/services/apiClient';
import { logisticsApi } from '@/services/logisticsApi';
import { disconnectReverbEcho } from '@/services/reverbClient';

interface AuthState {
  user: AuthUser | null;
  isHydrated: boolean;
  isLoading: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isHydrated: false,
  isLoading: false,

  hydrate: async () => {
    set({ isLoading: true });
    try {
      const token = await getAuthToken();
      if (!token) {
        set({ user: null, isHydrated: true, isLoading: false });
        return;
      }
      const user = await logisticsApi.getMe();
      set({ user, isHydrated: true, isLoading: false });
    } catch {
      await clearAuthToken();
      set({ user: null, isHydrated: true, isLoading: false });
    }
  },

  setSession: async (token, user) => {
    await saveAuthToken(token);
    set({ user, isHydrated: true });
  },

  refreshUser: async () => {
    try {
      const user = await logisticsApi.getMe();
      set({ user });
    } catch {
      // Ignore refresh failure if unauthenticated
    }
  },

  logout: async () => {
    try {
      await logisticsApi.logout();
    } catch {
      // Always clear local credentials
    }
    disconnectReverbEcho();
    await clearAuthToken();
    set({ user: null });
  },
}));
