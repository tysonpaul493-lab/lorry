import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { API_BASE_URL, getAdminToken } from './apiClient';

let echoInstance: Echo<'reverb'> | null = null;

export function getAdminReverbEcho(): Echo<'reverb'> | null {
  const token = getAdminToken();
  if (!token) return null;

  if (echoInstance) {
    return echoInstance;
  }

  const rootUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const host = import.meta.env.VITE_REVERB_HOST || '127.0.0.1';
  const port = Number(import.meta.env.VITE_REVERB_PORT || 8085);
  const scheme = import.meta.env.VITE_REVERB_SCHEME || 'http';

  (window as unknown as Record<string, unknown>).Pusher = Pusher;

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY || 'fr8pulse-reverb-key',
    wsHost: host,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${rootUrl}/api/v1/broadcasting/auth`,
    auth: {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    },
  });

  return echoInstance;
}

export function disconnectAdminReverbEcho(): void {
  if (echoInstance) {
    echoInstance.disconnect();
    echoInstance = null;
  }
}
