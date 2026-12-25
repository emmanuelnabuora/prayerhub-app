-- PrayerHub release 8: prayer challenges and answered prayers.
-- Safe to run more than once, and safe while release 7 is live: it only adds things.
alter table prayer_requests add column if not exists answered_at timestamptz;
alter table prayer_requests add column if not exists answer_note text;

-- One group praying through a plan together, or one person on their own. The words
-- for each day live in the app; "plan" is their name.
create table if not exists challenges (
  id uuid primary key default gen_random_uuid(),
  plan text not null,
  days int not null check (days between 1 and 60),
  start_date date not null,
  group_id uuid references groups(id) on delete cascade,
  owner_id uuid references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((group_id is null) <> (owner_id is null))
);
create index if not exists idx_challenges_group on challenges(group_id);
create index if not exists idx_challenges_owner on challenges(owner_id);

create table if not exists challenge_days (
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  day int not null check (day >= 1),
  prayed_at timestamptz not null default now(),
  primary key (challenge_id, user_id, day)
);
alter table challenges enable row level security;
alter table challenge_days enable row level security;
