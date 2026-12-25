-- PrayerHub release 5: private groups can now be found, and people ask to join them.
-- Groups that were already private were promised to stay hidden, so this moves them
-- to "Invite only", which still is. It runs once: the audit entry marks it done.
with first_time as (
  insert into audit_logs (action, reason)
  select 'release_5_private_groups', 'Existing private groups became invite only, to stay hidden'
  where not exists (select 1 from audit_logs where action = 'release_5_private_groups')
  returning id
)
update groups set visibility = 'invite_only'
where visibility = 'private' and exists (select 1 from first_time);
