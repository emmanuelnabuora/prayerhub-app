import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { endSession } from './session';

// Central API client with automatic access-token refresh on 401, matching the
// auth flow implemented in apps/api/src/auth. Tokens live in SecureStore, never
// in plain component state or AsyncStorage.
export const api = axios.create({ baseURL: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1' });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Each refresh token works once. Several requests can fail together when the
// access token runs out, so they all share a single refresh.
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = await SecureStore.getItemAsync('refreshToken');
  if (!refreshToken) {
    await endSession();
    throw new Error('Signed out');
  }
  try {
    const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken });
    await SecureStore.setItemAsync('accessToken', data.accessToken);
    await SecureStore.setItemAsync('refreshToken', data.refreshToken);
    return data.accessToken;
  } catch (error: any) {
    // Only a clear "no" signs the person out. Bad signal must not.
    if (error.response?.status === 401 || error.response?.status === 403) await endSession();
    throw error;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    // A 401 from signing in means a wrong password, not an expired session.
    if (error.response?.status === 401 && !original._retry && (!original.url?.startsWith('/auth/') || original.url === '/auth/change-password')) {
      original._retry = true;
      refreshing ??= refreshAccessToken().finally(() => { refreshing = null; });
      original.headers.Authorization = `Bearer ${await refreshing}`;
      return api(original);
    }
    throw error;
  },
);
