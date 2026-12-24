// Names that could pass for PrayerHub itself.
const RESERVED = ['admin', 'administrator', 'moderator', 'official', 'prayerhub', 'prayerhubapp', 'prayer_hub', 'staff', 'support', 'system'];

export const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,30}$/;
export const USERNAME_RULES = 'Usernames can be 3 to 30 letters, numbers, dots or underscores';

export function isReservedUsername(username: string): boolean {
  return RESERVED.includes(username.toLowerCase());
}
