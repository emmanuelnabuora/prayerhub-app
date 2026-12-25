import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { notBlocked } from '../common/block-filter';
import { CreateGroupDto, UpdateGroupDto, ChangeMemberRoleDto, SetScheduleDto, PostDiscussionDto } from './dto';
import { NotificationsService } from '../notifications/notifications.service';

// Which groups someone ($1) can see, enforced in SQL rather than by hiding buttons:
// their own; public groups, which anyone can join; and private groups, which
// anyone can ask to join. Invite-only groups are never shown to outsiders.
const DISCOVERY_CLAUSE = `
  (exists (select 1 from group_members gm where gm.group_id = g.id and gm.user_id = $1)
   or (g.visibility in ('public', 'private') and ${notBlocked('$1', 'g.owner_id')}))
`;
const VIEWER_ASKED = `
  exists(select 1 from group_invites gi where gi.group_id = g.id and gi.invited_user_id = $1
           and gi.invited_by = $1 and gi.status = 'pending') as request_pending
`;

// Invite codes avoid letters and numbers that look alike (0/O, 1/I/L).
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newInviteCode(): string {
  return Array.from({ length: 10 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
}
export function inviteUrl(code: string): string {
  return `https://prayerhub.io/join/?code=${code}`;
}
const DEAD_LINK = 'This invite link no longer works. Ask the group leader for a new one.';

@Injectable()
export class GroupsService {
  constructor(@Inject(PG_POOL) private readonly db: Pool, private readonly notifications: NotificationsService) {}

  async create(userId: string, dto: CreateGroupDto) {
    const result = await this.db.query(
      `insert into groups (name, description, cover_image_url, visibility, group_type, owner_id, invite_code)
       values ($1, $2, $3, $4, $5, $6, $7) returning *`,
      [dto.name, dto.description ?? null, dto.coverImageUrl ?? null, dto.visibility,
       dto.groupType ?? 'prayer', userId, newInviteCode()],
    );
    const group = result.rows[0];
    await this.db.query(
      `insert into group_members (group_id, user_id, role) values ($1, $2, 'leader')`,
      [group.id, userId],
    );
    return this.findOne(group.id, userId);
  }

  async discover(userId: string, groupType?: string) {
    const result = await this.db.query(
      `select g.*, u.display_name as owner_name,
              (select count(*) from group_members gm where gm.group_id = g.id) as member_count,
              exists(select 1 from group_members gm where gm.group_id = g.id and gm.user_id = $1) as is_member,
              ${VIEWER_ASKED}
       from groups g
       join users u on u.id = g.owner_id
       where g.deleted_at is null and ${DISCOVERY_CLAUSE}
         ${groupType ? 'and g.group_type = $2' : ''}
       order by g.created_at desc`,
      groupType ? [userId, groupType] : [userId],
    );
    return result.rows.map(this.serialize);
  }

  // The newest prayer or message in each of this person's groups, for Home.
  async activity(userId: string, limit = 4) {
    const result = await this.db.query(
      `select g.id as "groupId", g.name as "groupName", latest.kind, latest.item_id as "itemId",
              latest.text, latest.author_name as "authorName", latest.created_at as "createdAt"
       from group_members me
       join groups g on g.id = me.group_id and g.deleted_at is null
       join lateral (
         select * from (
           (select 'prayer' as kind, pr.id as item_id, pr.title as text,
                   case when pr.is_anonymous then null else u.display_name end as author_name, pr.created_at
              from prayer_requests pr join users u on u.id = pr.user_id
             where pr.group_id = g.id and pr.visibility in ('group', 'public') and pr.deleted_at is null
               and ${notBlocked('$1', 'pr.user_id')}
             order by pr.created_at desc limit 1)
           union all
           (select 'discussion', gd.id, gd.body, u.display_name, gd.created_at
              from group_discussions gd join users u on u.id = gd.user_id
             where gd.group_id = g.id and ${notBlocked('$1', 'gd.user_id')}
             order by gd.created_at desc limit 1)
         ) both_kinds order by created_at desc limit 1
       ) latest on true
       where me.user_id = $1
       order by latest.created_at desc
       limit $2`,
      [userId, limit],
    );
    return result.rows;
  }

  async myGroups(userId: string) {
    const result = await this.db.query(
      `select g.*, u.display_name as owner_name,
              (select count(*) from group_members gm2 where gm2.group_id = g.id) as member_count,
              true as is_member, gm.role as viewer_role
       from group_members gm
       join groups g on g.id = gm.group_id
       join users u on u.id = g.owner_id
       where gm.user_id = $1 and g.deleted_at is null
       order by gm.joined_at desc`,
      [userId],
    );
    return result.rows.map(this.serialize);
  }

  async findOne(id: string, userId: string) {
    const result = await this.db.query(
      `select g.*, u.display_name as owner_name,
              (select count(*) from group_members gm where gm.group_id = g.id) as member_count,
              exists(select 1 from group_members gm where gm.group_id = g.id and gm.user_id = $1) as is_member,
              (select role from group_members gm where gm.group_id = g.id and gm.user_id = $1) as viewer_role,
              ${VIEWER_ASKED},
              (select count(*) from group_invites gi join users ru on ru.id = gi.invited_user_id
                 where gi.group_id = g.id and gi.status = 'pending' and gi.invited_by = gi.invited_user_id
                   and ru.deleted_at is null and ru.suspended_at is null) as pending_requests
       from groups g join users u on u.id = g.owner_id
       where g.id = $2 and g.deleted_at is null and ${DISCOVERY_CLAUSE}`,
      [userId, id],
    );
    if (!result.rowCount) throw new NotFoundException('Group not found or not visible');
    return this.serialize(result.rows[0]);
  }

  async update(id: string, userId: string, dto: UpdateGroupDto) {
    await this.assertLeader(id, userId);
    await this.db.query(
      `update groups set name = coalesce($2, name), description = coalesce($3, description),
         cover_image_url = coalesce($4, cover_image_url), visibility = coalesce($5, visibility),
         updated_at = now()
       where id = $1`,
      [id, dto.name?.trim(), dto.description, dto.coverImageUrl, dto.visibility],
    );
    return this.findOne(id, userId);
  }

  // Closes the group for everyone. One statement, so it can't stop half way.
  // Memberships go too, which is what hides the group's prayers and discussion.
  async remove(id: string, userId: string) {
    await this.assertLeader(id, userId);
    await this.db.query(
      `with closed as (
         update groups set deleted_at = now(), invite_code = null where id = $1 and deleted_at is null returning id
       ), members as (
         delete from group_members where group_id in (select id from closed)
       )
       update group_invites set status = 'revoked'
        where status = 'pending' and group_id in (select id from closed)`,
      [id],
    );
    return { success: true };
  }

  // Anyone in a public group can share its link. Other groups: leaders and moderators.
  async inviteLink(id: string, userId: string) {
    const group = await this.findOne(id, userId);
    if (!group.isMember) throw new ForbiddenException('Not a member of that group');
    if (group.visibility !== 'public') await this.assertModerator(id, userId);
    const result = await this.db.query(
      `update groups set invite_code = coalesce(invite_code, $2) where id = $1 returning invite_code`,
      [id, newInviteCode()],
    );
    return { code: result.rows[0].invite_code, url: inviteUrl(result.rows[0].invite_code) };
  }

  async resetInviteLink(id: string, userId: string) {
    await this.assertModerator(id, userId);
    const code = newInviteCode();
    await this.db.query('update groups set invite_code = $2 where id = $1 and deleted_at is null', [id, code]);
    return { code, url: inviteUrl(code) };
  }

  // What someone with a link sees before joining: only what is needed to decide.
  async previewInvite(code: string, userId: string) {
    const group = await this.findByCode(code, userId);
    const pending = await this.pendingRequest(group.id, userId);
    return {
      id: group.id, name: group.name, description: group.description, groupType: group.group_type,
      visibility: group.visibility, memberCount: Number(group.member_count),
      isMember: Boolean(group.is_member), requestPending: Boolean(pending.rowCount),
    };
  }

  // Private groups still need the leader's yes. A link to any other group joins straight away.
  async joinByCode(code: string, userId: string) {
    const group = await this.findByCode(code, userId);
    if (group.is_member) return { status: 'joined', groupId: group.id };
    if (group.visibility === 'private') {
      await this.requestToJoin(group.id, group.name, userId);
      return { status: 'pending_approval', groupId: group.id };
    }
    await this.db.query(
      `insert into group_members (group_id, user_id, role) values ($1, $2, 'member') on conflict do nothing`,
      [group.id, userId],
    );
    await this.db.query(
      `update group_invites set status = 'accepted' where group_id = $1 and invited_user_id = $2 and status = 'pending'`,
      [group.id, userId],
    );
    return { status: 'joined', groupId: group.id };
  }

  async listJoinRequests(id: string, userId: string) {
    await this.assertModerator(id, userId);
    const result = await this.db.query(
      `select gi.id, gi.created_at as "createdAt", u.id as "userId", u.username,
              u.display_name as "displayName", u.avatar_url as "avatarUrl"
       from group_invites gi join users u on u.id = gi.invited_user_id
       where gi.group_id = $1 and gi.status = 'pending' and gi.invited_by = gi.invited_user_id
         and u.deleted_at is null and u.suspended_at is null
       order by gi.created_at asc`,
      [id],
    );
    return result.rows;
  }

  private async findByCode(code: string, userId: string) {
    const result = await this.db.query(
      `select g.*, (select count(*) from group_members gm where gm.group_id = g.id) as member_count,
              exists(select 1 from group_members gm where gm.group_id = g.id and gm.user_id = $2) as is_member
       from groups g
       where g.invite_code = upper($1) and g.deleted_at is null and ${notBlocked('$2', 'g.owner_id')}`,
      [code.trim(), userId],
    );
    if (!result.rowCount) throw new NotFoundException(DEAD_LINK);
    return result.rows[0];
  }

  private pendingRequest(groupId: string, userId: string) {
    return this.db.query(
      `select 1 from group_invites
       where group_id = $1 and invited_user_id = $2 and invited_by = $2 and status = 'pending'`,
      [groupId, userId],
    );
  }

  private async requestToJoin(groupId: string, groupName: string, userId: string) {
    const created = await this.db.query(
      `insert into group_invites (group_id, invited_user_id, invited_by, status)
       select $1::uuid, $2::uuid, $2::uuid, 'pending'
       where not exists (select 1 from group_invites
         where group_id = $1 and invited_user_id = $2 and invited_by = $2 and status = 'pending')
       returning id`,
      [groupId, userId],
    );
    if (!created.rowCount) return; // Asked already: don't notify the leaders twice.
    const person = await this.db.query('select display_name from users where id = $1', [userId]);
    const leaders = await this.db.query(
      `select user_id from group_members where group_id = $1 and role in ('leader', 'moderator')`, [groupId],
    );
    for (const leader of leaders.rows) {
      await this.notifications.create(leader.user_id, 'group_join_requested', {
        groupId, groupName, requestedBy: userId, requestedByName: person.rows[0]?.display_name,
      });
    }
  }

  // From Discover or search: public groups join straight away, private groups send
  // the leaders a request, and invite-only groups need their link.
  async join(id: string, userId: string) {
    const group = await this.db.query('select name, visibility from groups where id = $1 and deleted_at is null', [id]);
    if (!group.rowCount) throw new NotFoundException('Group not found');

    const existing = await this.db.query(
      'select 1 from group_members where group_id = $1 and user_id = $2', [id, userId],
    );
    if (existing.rowCount) throw new ConflictException('Already a member');

    if (group.rows[0].visibility === 'invite_only') {
      throw new ForbiddenException('You need an invite link to join this group');
    }
    if (group.rows[0].visibility === 'public') {
      await this.db.query(
        `insert into group_members (group_id, user_id, role) values ($1, $2, 'member')`,
        [id, userId],
      );
      return { status: 'joined' };
    }

    await this.requestToJoin(id, group.rows[0].name, userId);
    return { status: 'pending_approval' };
  }

  async leave(id: string, userId: string) {
    const member = await this.db.query(
      'select role from group_members where group_id = $1 and user_id = $2', [id, userId],
    );
    if (!member.rowCount) throw new NotFoundException('Not a member');
    if (member.rows[0].role === 'leader') {
      const otherLeaders = await this.db.query(
        `select 1 from group_members where group_id = $1 and role = 'leader' and user_id != $2`,
        [id, userId],
      );
      if (!otherLeaders.rowCount) {
        throw new ForbiddenException('Make someone else a leader before you leave, or delete the group');
      }
    }
    await this.db.query('delete from group_members where group_id = $1 and user_id = $2', [id, userId]);
    return { success: true };
  }

  async invite(id: string, actorId: string, invitedUserId: string) {
    await this.assertModerator(id, actorId);
    await this.db.query(
      `insert into group_invites (group_id, invited_user_id, invited_by, status)
       values ($1, $2, $3, 'pending')`,
      [id, invitedUserId, actorId],
    );
    return { success: true };
  }

  async respondToInvite(inviteId: string, userId: string, accept: boolean) {
    const invite = await this.db.query('select * from group_invites where id = $1', [inviteId]);
    if (!invite.rowCount) throw new NotFoundException('Invite not found');
    const row = invite.rows[0];
    if (row.invited_user_id !== userId) throw new ForbiddenException('Not your invite');
    if (row.invited_by === row.invited_user_id) {
      throw new ForbiddenException('This is a join request awaiting leader approval, not an invite to respond to');
    }

    await this.db.query(
      `update group_invites set status = $2 where id = $1`,
      [inviteId, accept ? 'accepted' : 'declined'],
    );
    if (accept) {
      await this.db.query(
        `insert into group_members (group_id, user_id, role) values ($1, $2, 'member')
         on conflict do nothing`,
        [row.group_id, userId],
      );
    }
    return { success: true };
  }

  async approveJoinRequest(inviteId: string, actorId: string, approve: boolean) {
    const invite = await this.db.query('select * from group_invites where id = $1', [inviteId]);
    if (!invite.rowCount) throw new NotFoundException('Request not found');
    const row = invite.rows[0];
    if (row.invited_by !== row.invited_user_id) throw new ForbiddenException('Not a self-request');
    await this.assertModerator(row.group_id, actorId);
    if (row.status !== 'pending') throw new ConflictException('This request was already answered');

    await this.db.query('update group_invites set status = $2 where id = $1',
      [inviteId, approve ? 'accepted' : 'declined']);
    if (approve) {
      await this.db.query(
        `insert into group_members (group_id, user_id, role) values ($1, $2, 'member')
         on conflict do nothing`,
        [row.group_id, row.invited_user_id],
      );
      const group = await this.db.query('select name from groups where id = $1', [row.group_id]);
      await this.notifications.create(row.invited_user_id, 'group_join_approved', {
        groupId: row.group_id,
        groupName: group.rows[0]?.name,
      });
    }
    return { success: true };
  }

  async listMembers(id: string, userId: string) {
    const group = await this.findOne(id, userId);
    if (!group.isMember && group.visibility !== 'public') {
      throw new ForbiddenException('Only members can see who is in this group');
    }
    const result = await this.db.query(
      `select gm.user_id, gm.role, gm.joined_at, u.username, u.display_name, u.avatar_url
       from group_members gm join users u on u.id = gm.user_id and u.deleted_at is null
       where gm.group_id = $1
       order by (gm.role = 'leader') desc, (gm.role = 'moderator') desc, gm.joined_at asc`,
      [id],
    );
    return result.rows;
  }

  async changeMemberRole(id: string, actorId: string, targetUserId: string, dto: ChangeMemberRoleDto) {
    await this.assertLeader(id, actorId);
    if (targetUserId === actorId) throw new ForbiddenException('Ask another leader to change your role');
    await this.db.query(
      'update group_members set role = $3 where group_id = $1 and user_id = $2',
      [id, targetUserId, dto.role],
    );
    return { success: true };
  }

  async removeMember(id: string, actorId: string, targetUserId: string) {
    await this.assertModerator(id, actorId);
    const target = await this.db.query(
      'select role from group_members where group_id = $1 and user_id = $2', [id, targetUserId],
    );
    if (target.rows[0]?.role === 'leader') await this.assertLeader(id, actorId);
    await this.db.query('delete from group_members where group_id = $1 and user_id = $2', [id, targetUserId]);
    return { success: true };
  }

  async setSchedule(id: string, actorId: string, dto: SetScheduleDto) {
    await this.assertLeader(id, actorId);
    await this.db.query(
      `update groups set recurring_schedule = $2, updated_at = now() where id = $1`,
      [id, JSON.stringify(dto.schedule)],
    );
    return this.findOne(id, actorId);
  }

  private async assertLeader(groupId: string, userId: string) {
    const result = await this.db.query(
      `select role from group_members where group_id = $1 and user_id = $2`, [groupId, userId],
    );
    if (result.rows[0]?.role !== 'leader') throw new ForbiddenException('Leader only');
  }

  private async assertModerator(groupId: string, userId: string) {
    const result = await this.db.query(
      `select role from group_members where group_id = $1 and user_id = $2`, [groupId, userId],
    );
    const role = result.rows[0]?.role;
    if (role !== 'leader' && role !== 'moderator') throw new ForbiddenException('Leader/moderator only');
  }

  async listDiscussions(groupId: string, userId: string) {
    const membership = await this.db.query(
      "select 1 from group_members where group_id = $1 and user_id = $2",
      [groupId, userId],
    );
    if (!membership.rowCount) throw new ForbiddenException("Not a member of that group");
    const result = await this.db.query(
      `select gd.id, gd.body, gd.scripture_reference as "scriptureReference", gd.created_at as "createdAt",
              u.id as "authorId", u.display_name as "authorName", u.avatar_url as "authorAvatarUrl"
       from group_discussions gd join users u on u.id = gd.user_id
       where gd.group_id = $1 and ${notBlocked('$2', 'gd.user_id')}
       order by gd.created_at asc`,
      [groupId, userId],
    );
    return result.rows;
  }
  async postDiscussion(groupId: string, userId: string, dto: PostDiscussionDto) {
    const membership = await this.db.query(
      "select 1 from group_members where group_id = $1 and user_id = $2",
      [groupId, userId],
    );
    if (!membership.rowCount) throw new ForbiddenException("Not a member of that group");
    const result = await this.db.query(
      `insert into group_discussions (group_id, user_id, body, scripture_reference)
       values ($1, $2, $3, $4) returning id, created_at`,
      [groupId, userId, dto.body, dto.scriptureReference ?? null],
    );
    return result.rows[0];
  }
  private serialize(row: any) {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      coverImageUrl: row.cover_image_url,
      visibility: row.visibility,
      groupType: row.group_type,
      ownerName: row.owner_name,
      memberCount: Number(row.member_count ?? 0),
      isMember: Boolean(row.is_member),
      requestPending: Boolean(row.request_pending) && !row.is_member,
      viewerRole: row.viewer_role ?? null,
      pendingRequests: row.viewer_role === 'leader' || row.viewer_role === 'moderator' ? Number(row.pending_requests ?? 0) : 0,
      // When a private group meets is for its members.
      recurringSchedule: row.is_member || row.visibility === 'public' ? row.recurring_schedule ?? null : null,
      createdAt: row.created_at,
    };
  }
}
