import { useSyncExternalStore } from 'react';

// The message waiting to be sent, or null when the sheet is closed. Any screen
// can open the sheet; <InviteSheet /> at the top of the app shows it.
export type InviteMessage = { title: string; message: string };

let current: InviteMessage | null = null;
const listeners = new Set<() => void>();
const set = (next: InviteMessage | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

export const openInviteSheet = (invite: InviteMessage) => set(invite);
export const closeInviteSheet = () => set(null);

export function useInviteSheet() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    () => current,
  );
}
