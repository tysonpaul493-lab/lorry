import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DRIVER_TOKEN_KEY = 'fr8pulse_driver_token';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(DRIVER_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function saveDriverToken(token: string): Promise<void> {
  await AsyncStorage.setItem(DRIVER_TOKEN_KEY, token);
}

export async function getDriverToken(): Promise<string | null> {
  return AsyncStorage.getItem(DRIVER_TOKEN_KEY);
}

export async function clearDriverToken(): Promise<void> {
  await AsyncStorage.removeItem(DRIVER_TOKEN_KEY);
}
