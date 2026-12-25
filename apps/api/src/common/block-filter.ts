// SQL condition that is true only when neither person has blocked the other and
// the author's account is neither suspended nor deleted.
// Used by every list of user-generated content so that blocking someone really
// does hide their content (and hides yours from them), as the app promises.
// Both arguments must be trusted SQL fragments such as "$1" or "p.user_id".
export function notBlocked(viewer: string, author: string): string {
  return `not exists (
    select 1 from blocks b
    where (b.blocker_id = ${viewer} and b.blocked_id = ${author})
       or (b.blocker_id = ${author} and b.blocked_id = ${viewer}))
    and not exists (select 1 from users su where su.id = ${author} and (su.suspended_at is not null or su.deleted_at is not null))`;
}
