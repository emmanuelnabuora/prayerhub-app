import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { UpdateProfileDto } from './dto';
import { isReservedUsername } from '../common/username';
import { notBlocked } from '../common/block-filter';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class UsersService {
  constructor(@Inject(PG_POOL) private readonly db: Pool, private readonly notifications: NotificationsService) {}

  async findById(id: string, requestingUserId?: string) {
    const result = await this.db.query(
      `select u.id, u.username, u.display_name as "displayName", u.avatar_url as "avatarUrl",
              u.country, u.timezone, u.languages,
              u.church_affiliation as "churchAffiliation", u.bio, u.created_at as "createdAt",
              coalesce(
                (select array_agg(ui.interest) from user_interests ui where ui.user_id = u.id),
                array[]::text[]
              ) as interests,
              (select count(*) from prayer_interactions pi where pi.user_id = u.id and pi.type = 'prayed') as "prayerCount",
              (select count(*) from group_members gm where gm.user_id = u.id) as "groupCount",
              (select count(*) from group_members gm join groups g on g.id = gm.group_id
                 where gm.user_id = u.id and g.group_type = 'bible_study') as "studyCount",
              (select count(*) from follows f where f.follower_id = u.id) as "followingCount",
              (select count(*) from follows f where f.followee_id = u.id) as "followerCount",
              exists(select 1 from follows f where f.follower_id = $2 and f.followee_id = u.id) as "viewerFollows"
       from users u where u.id = $1 and u.deleted_at is null and u.suspended_at is null`,
      [id, requestingUserId ?? null],
    );
    if (!result.rowCount) throw new NotFoundException('User not found');
    const row = result.rows[0];
    return {
      ...row,
      // Release 3 of the app reads this older name on other people's profiles.
      display_name: row.displayName,
      prayerCount: Number(row.prayerCount),
      groupCount: Number(row.groupCount),
      studyCount: Number(row.studyCount),
      followingCount: Number(row.followingCount),
      followerCount: Number(row.followerCount),
      ...(!requestingUserId || requestingUserId === id ? { requestCount: await this.countRequests(id) } : {}),
    };
  }

  // Only sent to the person themselves, because it includes anonymous requests.
  private async countRequests(userId: string): Promise<number> {
    const result = await this.db.query(
      'select count(*) from prayer_requests where user_id = $1 and deleted_at is null', [userId],
    );
    return Number(result.rows[0].count);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.username !== undefined) await this.changeUsername(userId, dto.username);

    await this.db.query(
      `update users set
         avatar_url = case when $8::text is null then avatar_url else nullif($8::text, '') end,
         display_name = coalesce($2, display_name),
         country = coalesce($3, country),
         timezone = coalesce($4, timezone),
         languages = coalesce($5, languages),
         church_affiliation = coalesce($6, church_affiliation),
         bio = coalesce($7, bio),
         updated_at = now()
       where id = $1`,
      [userId, dto.displayName?.trim(), dto.country, dto.timezone, dto.languages,
       dto.churchAffiliation, dto.bio, dto.avatarUrl],
    );

    if (dto.interests) {
      await this.db.query('delete from user_interests where user_id = $1', [userId]);
      for (const interest of dto.interests) {
        await this.db.query(
          'insert into user_interests (user_id, interest) values ($1, $2)',
          [userId, interest],
        );
      }
    }

    return this.findById(userId);
  }

  private async changeUsername(userId: string, username: string) {
    if (isReservedUsername(username)) throw new BadRequestException('That username is not available');
    const taken = await this.db.query(
      'select 1 from users where lower(username) = lower($1) and id <> $2',
      [username, userId],
    );
    if (taken.rowCount) throw new ConflictException('That username is already taken');
    try {
      await this.db.query('update users set username = $2 where id = $1', [userId, username]);
    } catch (err: any) {
      // Someone else took it in the same instant.
      if (err?.code === '23505') throw new ConflictException('That username is already taken');
      throw err;
    }
  }

  async follow(followerId: string, followeeId: string) {
    if (followerId === followeeId) throw new ForbiddenException('Cannot follow yourself');
    const blocked = await this.db.query(
      'select 1 from blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)',
      [followerId, followeeId],
    );
    if (blocked.rowCount) throw new ForbiddenException('Cannot follow a blocked user');

    const added = await this.db.query(
      `insert into follows (follower_id, followee_id) values ($1, $2) on conflict do nothing`,
      [followerId, followeeId],
    );
    // Following again, or on and off, only tells them once.
    if (added.rowCount) {
      await this.db.query(
        `insert into notifications (user_id, type, payload)
         select $2, 'new_follower', jsonb_build_object('followerId', u.id, 'followerName', u.display_name)
         from users u where u.id = $1 and not exists (
           select 1 from notifications n
           where n.user_id = $2 and n.type = 'new_follower' and n.payload->>'followerId' = u.id::text)`,
        [followerId, followeeId],
      );
    }
    return { success: true };
  }

  async unfollow(followerId: string, followeeId: string) {
    await this.db.query('delete from follows where follower_id = $1 and followee_id = $2', [followerId, followeeId]);
    return { success: true };
  }

  async block(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) throw new ForbiddenException('Cannot block yourself');
    await this.db.query('insert into blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing', [blockerId, blockedId]);
    // Blocking severs any existing follow relationship in both directions.
    await this.db.query(
      'delete from follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)',
      [blockerId, blockedId],
    );
    return { success: true };
  }

  async unblock(blockerId: string, blockedId: string) {
    await this.db.query('delete from blocks where blocker_id = $1 and blocked_id = $2', [blockerId, blockedId]);
    return { success: true };
  }

  async listBlocked(userId: string) {
    const result = await this.db.query(
      `select u.id, u.username, u.display_name as "displayName", u.avatar_url as "avatarUrl"
       from blocks b join users u on u.id = b.blocked_id
       where b.blocker_id = $1
       order by b.created_at desc`,
      [userId],
    );
    return result.rows;
  }

  async listFollowers(userId: string) {
    const result = await this.db.query(
      `select u.id, u.username, u.display_name, u.avatar_url from follows f
       join users u on u.id = f.follower_id where f.followee_id = $1`,
      [userId],
    );
    return result.rows;
  }

  async listFollowing(userId: string) {
    const result = await this.db.query(
      `select u.id, u.username, u.display_name, u.avatar_url from follows f
       join users u on u.id = f.followee_id where f.follower_id = $1`,
      [userId],
    );
    return result.rows;
  }

  async search(query: string, viewerId: string) {
    const result = await this.db.query(
      `select id, username, display_name, avatar_url from users
       where deleted_at is null and (username ilike $1 or display_name ilike $1)
         and ${notBlocked('$2', 'users.id')}
       limit 20`,
      [`%${query}%`, viewerId],
    );
    return result.rows;
  }

  // Soft-delete, matching the deleted_at pattern used everywhere else in this
  // schema — never hard-deletes a row, so moderation/audit history referencing
  // this user (reports, past messages, etc.) stays intact.
  async deleteAccount(userId: string) {
    await this.db.query('update users set deleted_at = now() where id = $1', [userId]);
    await this.db.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null', [userId]);
    return { success: true };
  }
}
