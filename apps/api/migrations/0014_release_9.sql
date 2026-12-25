-- PrayerHub release 9: password reset and sign-in protection, and an end to AI
-- processing of prayers and posts. Safe to run more than once.
create table if not exists password_resets (
  user_id uuid primary key references users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  tries int not null default 0
);
create table if not exists auth_attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists idx_auth_attempts_key on auth_attempts(key, at);
alter table password_resets enable row level security;
alter table auth_attempts enable row level security;

-- Forget what Voyage AI worked out from prayers and posts. Nothing used it.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'prayer_requests' and column_name = 'embedding') then
    execute 'update prayer_requests set embedding = null where embedding is not null';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'posts' and column_name = 'embedding') then
    execute 'update posts set embedding = null where embedding is not null';
  end if;
end $$;
