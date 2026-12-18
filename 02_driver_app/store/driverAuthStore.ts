import { create } from 'zustand';
import type { DriverUser } from '@/types';
import { clearDriverToken, getDriverToken, saveDriverToken } from '@/services/apiClient';
import { driverApi } from '@/services/driverApi';
import { disconnectDriverReverbEcho } from '@/services/reverbClient';

interface DriverAuthState {
  user: DriverUser | null;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: DriverUser) => Promise<void>;
  logout: () => Promise<void>;
}

export const useDriverAuthStore = create<DriverAuthState>((set) => ({
  user: null,
  isHydrated: false,

  hydrate: async () => {
    try {
      const token = await getDriverToken();
      if (!token) {
        set({ user: null, isHydrated: true });
        return;
      }
      const user = await driverApi.getMe();
      set({ user, isHydrated: true });
    } catch {
      await clearDriverToken();
      set({ user: null, isHydrated: true });
    }
  },

  setSession: async (token, user) => {
    await saveDriverToken(token);
    set({ user, isHydrated: true });
  },

  logout: async () => {
    try {
      await driverApi.logout();
    } catch {
      // ignore network error
    }
    disconnectDriverReverbEcho();
    await clearDriverToken();
    set({ user: null });
  },
}));
