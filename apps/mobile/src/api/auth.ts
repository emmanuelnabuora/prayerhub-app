import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { api } from './client';
import { AUTH_STATUS_KEY, endSession } from './session';

export { AUTH_STATUS_KEY };

// Auth tokens are persisted in SecureStore (never AsyncStorage/plain state),
// matching the pattern client.ts already uses for its refresh interceptor.
// isAuthenticated is tracked via React Query's cache so App.tsx can reactively
// show LoginScreen vs the main Tab.Navigator without prop drilling.

async function persistTokens(data: { accessToken: string; refreshToken: string }) {
  await SecureStore.setItemAsync('accessToken', data.accessToken);
  await SecureStore.setItemAsync('refreshToken', data.refreshToken);
}

export async function getStoredAccessToken() {
  return SecureStore.getItemAsync('accessToken');
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: { email: string; password: string }) =>
      (await api.post('/auth/login', credentials)).data,
    onSuccess: async (data) => {
      await persistTokens(data);
      queryClient.setQueryData(AUTH_STATUS_KEY, true);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { email: string; password: string; username: string; displayName: string }) =>
      (await api.post('/auth/register', payload)).data,
    onSuccess: async (data) => {
      await persistTokens(data);
      queryClient.setQueryData(AUTH_STATUS_KEY, true);
    },
  });
}

// Emails a 6-digit code to choose a new password with.
export function useForgotPassword() {
  return useMutation({ mutationFn: async (email: string) => (await api.post('/auth/forgot-password', { email })).data });
}

// The right code also signs this phone in.
export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (reset: { email: string; code: string; newPassword: string }) => (await api.post('/auth/reset-password', reset)).data,
    onSuccess: async (data) => {
      await persistTokens(data);
      queryClient.setQueryData(AUTH_STATUS_KEY, true);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (change: { currentPassword: string; newPassword: string }) => (await api.post('/auth/change-password', change)).data,
    onSuccess: persistTokens,
  });
}

export function useLogout() {
  return useMutation({ mutationFn: endSession });
}

export function useGoogleSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (idToken: string) => (await api.post('/auth/google', { idToken })).data,
    onSuccess: async (data) => {
      await persistTokens(data);
      queryClient.setQueryData(AUTH_STATUS_KEY, true);
    },
  });
}
