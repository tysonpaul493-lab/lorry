import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { API_BASE_URL, getAuthToken } from './apiClient';

let echoInstance: Echo<'reverb'> | null = null;

export async function getReverbEcho(): Promise<Echo<'reverb'> | null> {
  const token = await getAuthToken();
  if (!token) return null;

  if (echoInstance) {
    return echoInstance;
  }

  const rootUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const host = process.env.EXPO_PUBLIC_REVERB_HOST || 'localhost';
  const port = Number(process.env.EXPO_PUBLIC_REVERB_PORT || 8080);
  const scheme = process.env.EXPO_PUBLIC_REVERB_SCHEME || 'http';

  (globalThis as Record<string, unknown>).Pusher = Pusher;

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key: process.env.EXPO_PUBLIC_REVERB_APP_KEY || 'fr8pulse-reverb-key',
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

export function disconnectReverbEcho(): void {
  if (echoInstance) {
    echoInstance.disconnect();
    echoInstance = null;
  }
}
