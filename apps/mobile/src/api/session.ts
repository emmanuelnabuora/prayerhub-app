import * as SecureStore from 'expo-secure-store';
import { queryClient } from './queryClient';

export const AUTH_STATUS_KEY = ['auth', 'status'];

// Signs this phone out and forgets everything loaded for that person, so the
// next person to sign in never sees their data.
export async function endSession() {
  await SecureStore.deleteItemAsync('accessToken');
  await SecureStore.deleteItemAsync('refreshToken');
  queryClient.setQueryData(AUTH_STATUS_KEY, false);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== AUTH_STATUS_KEY[0] });
}
