import { useEffect, useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

// Group invite links look like https://prayerhub.io/join/?code=ABCDEFGHJK. Someone
// may tap one before they have signed in, so the code waits here until the app
// can open it.
let pending: string | null = null;
const listeners = new Set<() => void>();

const CODE = '[A-HJ-NP-Za-hj-np-z2-9]{10}';

// Accepts a whole link or just the code, however it was pasted.
export function readInviteCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(new RegExp(`join/?\\?(?:[^#]*&)?code=(${CODE})(?![A-Za-z0-9])`)) ?? text.trim().match(new RegExp(`^(${CODE})$`));
  return match ? match[1].toUpperCase() : null;
}

function receive(url: string | null) {
  const code = url && /join/.test(url) ? readInviteCode(url) : null;
  if (!code) return;
  pending = code;
  listeners.forEach((listener) => listener());
}

export function takePendingInvite(): string | null {
  const code = pending;
  if (!code) return null;
  pending = null;
  listeners.forEach((listener) => listener());
  return code;
}

export function subscribeToInvites(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useHasPendingInvite() {
  return useSyncExternalStore(subscribeToInvites, () => pending !== null);
}

// Used once, at the top of the app.
export function useInviteLinks() {
  useEffect(() => {
    Linking.getInitialURL().then(receive).catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    return () => subscription.remove();
  }, []);
}
