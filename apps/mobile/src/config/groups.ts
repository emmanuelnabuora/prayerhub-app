// What each group setting means, in the words people see. The server enforces it.
export type GroupVisibility = 'public' | 'private' | 'invite_only';

export const VISIBILITY_OPTIONS: { value: GroupVisibility; label: string; help: string }[] = [
  { value: 'public', label: 'Public', help: 'Anyone can find this group and join.' },
  { value: 'private', label: 'Private', help: 'Hidden from others. People need your invite link, and you approve each one.' },
  { value: 'invite_only', label: 'Invite only', help: 'Hidden from others. Anyone with your invite link joins straight away.' },
];

export const visibilityLabel = (value: string) => VISIBILITY_OPTIONS.find((o) => o.value === value)?.label ?? value;
export const groupTypeLabel = (value: string) =>
  ({ prayer: 'Prayer group', cell: 'Cell group', bible_study: 'Bible study' } as Record<string, string>)[value] ?? 'Group';
export const memberCountLabel = (count: number) => `${count} ${count === 1 ? 'member' : 'members'}`;
