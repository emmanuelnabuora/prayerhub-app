import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Challenge, useChallenges } from '../api/challenges';
import { dayNumber } from '../challenges/dates';
import { CHALLENGE_PLANS } from '../config/challenges';
import { dailyVerse } from '../config/dailyVerses';
import { openWhenReady, VerseTarget } from '../invites/inviteLinks';

// The daily verse notification. The phone itself is asked to show each day's verse,
// so nothing is sent from a server and it works with the app closed or offline.
// Phones only hold so many of these, so the next 60 days are planned each time the
// app is opened.
const DAYS_AHEAD = 60;
const CHANNEL = 'daily-verse';
const STORAGE_KEY = 'dailyVerseReminder';
const CHALLENGES_KEY = 'challengeReminders';
const QUERY_KEY = ['device', 'verse-reminder'];

// null means this person has never been asked.
export type Reminder = { enabled: boolean; hour: number } | null;
export const DEFAULT_HOUR = 7;

export function hourLabel(hour: number): string {
  if (hour === 12) return '12 noon';
  return `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`;
}

// Also show it if PrayerHub happens to be open at that moment.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function read(): Promise<Reminder> {
  const saved = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

// Challenges are remembered on the phone, so their days can be planned offline too.
type Saved = Pick<Challenge, 'id' | 'plan' | 'startDate'>;

async function savedChallenges(): Promise<Saved[]> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(CHALLENGES_KEY)) ?? '[]');
  } catch {
    return [];
  }
}

// During a challenge its prayer for the day takes the place of the daily verse, so
// there is only ever one notification a day.
function contentFor(when: Date, challenges: Saved[]) {
  for (const { id, plan: name, startDate } of challenges) {
    const day = dayNumber(startDate, when);
    const today = day >= 1 ? CHALLENGE_PLANS[name]?.days[day - 1] : undefined;
    if (today) return { title: `Day ${day}: ${today.title}`, body: today.focus, data: { kind: 'challenge', challengeId: id } };
  }
  const { label, text, ...target } = dailyVerse(when);
  return { title: label, body: text, data: { kind: 'verse', ...target } };
}

async function plan(reminder: Reminder) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!reminder?.enabled) return;
  const challenges = await savedChallenges();
  const now = new Date();
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, reminder.hour);
    if (when <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: contentFor(when, challenges),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
}

// Plans run one at a time, so two of them can't leave duplicates behind.
let planning: Promise<unknown> = Promise.resolve();
function replan(reminder: Reminder) {
  const next = planning.catch(() => undefined).then(() => plan(reminder));
  planning = next;
  return next;
}

async function allowed(): Promise<boolean> {
  // Android only shows its permission question once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Daily Bible verse',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function useReminder() {
  return useQuery({ queryKey: QUERY_KEY, queryFn: async () => (await read()) as Reminder, staleTime: Infinity });
}

export class NotAllowed extends Error {}

export function useSetReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    // Never waits for internet: this all happens on the phone.
    networkMode: 'always',
    mutationFn: async (reminder: NonNullable<Reminder>) => {
      if (reminder.enabled && !(await allowed())) throw new NotAllowed();
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(reminder));
      await replan(reminder);
      return reminder;
    },
    onSuccess: (reminder) => queryClient.setQueryData(QUERY_KEY, reminder),
  });
}

// Keeps the next 60 days planned. Used once, while someone is signed in.
export function useDailyVerseReminder() {
  const { data: challenges } = useChallenges();
  useEffect(() => {
    if (!challenges) return;
    const update = async () => {
      const next = JSON.stringify(challenges.slice(0, 10).map(({ id, plan: name, startDate }) => ({ id, plan: name, startDate })));
      if (next === ((await SecureStore.getItemAsync(CHALLENGES_KEY)) ?? '[]')) return;
      await SecureStore.setItemAsync(CHALLENGES_KEY, next);
      const reminder = await read();
      if (reminder?.enabled) await replan(reminder);
    };
    update().catch(() => undefined);
  }, [challenges]);

  useEffect(() => {
    let lastDay = '';
    const topUp = async () => {
      const today = new Date().toDateString();
      if (today === lastDay) return;
      lastDay = today;
      const reminder = await read();
      if (reminder?.enabled) await replan(reminder);
    };
    topUp().catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') topUp().catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);
}

// Opens the verse when its notification is tapped, including when that tap is what
// started the app. Used once, at the top of the app.
export function useVerseNotificationTaps() {
  useEffect(() => {
    let handled = '';
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data as ({ kind?: string; challengeId?: string } & VerseTarget) | undefined;
      const id = response?.notification.request.identifier ?? '';
      if (!data || id === handled) return;
      if (data.kind === 'challenge' && data.challengeId) openWhenReady({ kind: 'challenge', challengeId: data.challengeId });
      else if (data.kind === 'verse') openWhenReady({ kind: 'verse', bookId: data.bookId, chapter: data.chapter, verseStart: data.verseStart, verseEnd: data.verseEnd });
      else return;
      handled = id;
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
