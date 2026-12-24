-- PrayerHub release 4: invite links, account suspension, abandoned live rooms.
-- Safe to run more than once, and safe to run while release 3 is live: it only
-- adds optional columns.
alter table groups add column if not exists invite_code text;
create unique index if not exists idx_groups_invite_code on groups(invite_code) where invite_code is not null;
alter table users add column if not exists suspended_at timestamptz;
alter table live_rooms add column if not exists host_left_at timestamptz;
