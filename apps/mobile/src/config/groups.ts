// What each group setting means, in the words people see. The server enforces it.
export type GroupVisibility = 'public' | 'private' | 'invite_only';

export const VISIBILITY_OPTIONS: { value: GroupVisibility; label: string; help: string }[] = [
  { value: 'public', label: 'Public', help: 'Anyone can find this group and join.' },
  { value: 'private', label: 'Private', help: 'People can find this group and ask to join. You approve each one.' },
  { value: 'invite_only', label: 'Invite only', help: 'Hidden from others. Only people with your invite link can join.' },
];

export const visibilityLabel = (value: string) => VISIBILITY_OPTIONS.find((o) => o.value === value)?.label ?? value;

// What the button says to someone who isn't in the group yet.
export const joinLabel = (group: { visibility: string; requestPending?: boolean }) =>
  group.requestPending ? 'Request Sent' : group.visibility === 'public' ? 'Join' : 'Ask to Join';

export const groupTypeLabel = (value: string) =>
  ({ prayer: 'Prayer group', cell: 'Cell group', bible_study: 'Bible study' } as Record<string, string>)[value] ?? 'Group';
export const memberCountLabel = (count: number) => `${count} ${count === 1 ? 'member' : 'members'}`;
