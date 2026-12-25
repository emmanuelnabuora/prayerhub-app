import { useEffect, useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

// Group links look like https://prayerhub.io/join/?code=ABCDEFGHJK, and live room
// links like https://prayerhub.io/join/?room=<room id>. Someone may tap one before
// they have signed in, so it waits here until the app can open it.
// A tapped daily verse or challenge notification waits here in the same way.
export type VerseTarget = { bookId: string; chapter: number; verseStart: number; verseEnd: number };
export type Invite = { kind: 'group'; code: string } | { kind: 'room'; roomId: string } | ({ kind: 'verse' } & VerseTarget) | { kind: 'challenge'; challengeId: string };

let pending: Invite | null = null;
const listeners = new Set<() => void>();

const CODE = '[A-HJ-NP-Za-hj-np-z2-9]{10}';

// Accepts a whole link or just the code, however it was pasted.
export function readInviteCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(new RegExp(`join/?\\?(?:[^#]*&)?code=(${CODE})(?![A-Za-z0-9])`)) ?? text.trim().match(new RegExp(`^(${CODE})$`));
  return match ? match[1].toUpperCase() : null;
}

const ROOM_LINK = /join\/?\?(?:[^#]*&)?room=([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?![0-9a-f-])/i;

export const roomLink = (roomId: string) => `https://prayerhub.io/join/?room=${roomId}`;

function readInvite(url: string | null): Invite | null {
  if (!url || !/join/.test(url)) return null;
  const room = url.match(ROOM_LINK);
  if (room) return { kind: 'room', roomId: room[1].toLowerCase() };
  const code = readInviteCode(url);
  return code ? { kind: 'group', code } : null;
}

function receive(url: string | null) {
  const invite = readInvite(url);
  if (invite) openWhenReady(invite);
}

export function openWhenReady(target: Invite) {
  pending = target;
  listeners.forEach((listener) => listener());
}

export function takePendingInvite(): Invite | null {
  const invite = pending;
  if (!invite) return null;
  pending = null;
  listeners.forEach((listener) => listener());
  return invite;
}

export function subscribeToInvites(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePendingInviteKind() {
  return useSyncExternalStore(subscribeToInvites, () => pending?.kind);
}

// Used once, at the top of the app.
export function useInviteLinks() {
  useEffect(() => {
    Linking.getInitialURL().then(receive).catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    return () => subscription.remove();
  }, []);
}
