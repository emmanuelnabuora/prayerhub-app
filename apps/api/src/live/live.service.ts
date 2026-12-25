import { ForbiddenException, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { notBlocked } from '../common/block-filter';
import { SfuProvider, isNotFound } from './sfu.provider';
import { HOST_GRACE, LONGEST_ROOM, ROOM_IS_CURRENT } from './room-rules';
import { CreateRoomDto, InviteToRoomDto, RoomRoleChangeDto } from './dto';
import { randomUUID } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service';

// Room membership/role state is written to Postgres on every change (source of
// truth for history/moderation, per docs/02-ARCHITECTURE.md section 3). A real
// deployment additionally mirrors "who's live right now" into Redis for fast
// reads; that mirror is a caching concern layered on top of this service, not a
// replacement for it, so it's omitted here to keep this sprint's code testable
// without a Redis dependency.
// SQL condition: $1 already has a connection with this person. Room invitations
// only reach people who follow you, who you follow, or who share a group with you,
// so nobody can use them to contact strangers.
const CONNECTED = `(
  exists (select 1 from follows f where (f.follower_id = $1 and f.followee_id = u.id)
                                     or (f.follower_id = u.id and f.followee_id = $1))
  or exists (select 1 from group_members mine join group_members theirs on theirs.group_id = mine.group_id
             where mine.user_id = $1 and theirs.user_id = u.id))`;
const CAN_BE_INVITED = `u.id <> $1 and u.deleted_at is null and ${notBlocked('$1', 'u.id')} and ${CONNECTED}`;

@Injectable()
export class LiveRoomsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveRoomsService.name);
  private timer?: NodeJS.Timeout;
  private lastTidy = 0;

  constructor(
    @Inject(PG_POOL) private readonly db: Pool,
    private readonly sfu: SfuProvider,
    private readonly notifications: NotificationsService,
  ) {}

  // The timer only runs while Cloud Run gives this server processor time, so
  // rooms are also tidied whenever someone opens the list.
  onModuleInit() {
    this.timer = setInterval(() => this.tidyRooms().catch(() => undefined), 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async list(userId: string) {
    // Never let a slow audio server hold up the list for more than two seconds.
    await Promise.race([
      this.tidyRooms().catch((err) => this.logger.warn(`Could not tidy live rooms: ${err}`)),
      new Promise((resolve) => setTimeout(resolve, 2000).unref()),
    ]);
    const result = await this.db.query(
      `select lr.*, u.username as host_username, u.display_name as host_display_name,
              (select count(*) from room_participants rp
                 where rp.room_id = lr.id and rp.left_at is null) as listener_count
       from live_rooms lr
       join users u on u.id = lr.host_id
       where ${ROOM_IS_CURRENT} and ${notBlocked('$1', 'lr.host_id')}
       order by (lr.status = 'live') desc,
                case when lr.status = 'live' then lr.started_at end desc, lr.scheduled_for asc`,
      [userId],
    );
    return result.rows.map(this.serializeRoom);
  }

  async create(hostId: string, dto: CreateRoomDto) {
    if (dto.groupId) {
      const membership = await this.db.query(
        'select 1 from group_members where group_id = $1 and user_id = $2',
        [dto.groupId, hostId],
      );
      if (!membership.rowCount) throw new ForbiddenException('Not a member of that group');
    }

    const sfuRoomName = `room-${randomUUID()}`;
    const isImmediate = !dto.scheduledFor;

    const result = await this.db.query(
      `insert into live_rooms (host_id, group_id, title, topic, status, sfu_room_name,
                                scheduled_for, recurring_rule, started_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning *`,
      [hostId, dto.groupId ?? null, dto.title, dto.topic ?? null,
       isImmediate ? 'live' : 'scheduled', sfuRoomName,
       dto.scheduledFor ?? null, dto.recurringRule ?? null,
       isImmediate ? new Date() : null],
    );
    const room = result.rows[0];

    if (isImmediate) {
      await this.sfu.createRoom(sfuRoomName);
      await this.upsertParticipant(room.id, hostId, 'host', false);
      await this.logEvent(room.id, hostId, undefined, 'joined', { role: 'host' });
      const invited = new Set(await this.sendInvitations(room.id, hostId, dto));
      const followers = await this.db.query('select follower_id from follows where followee_id = $1', [hostId]);
      for (const f of followers.rows) {
        if (invited.has(f.follower_id)) continue; // One notice about a room is enough.
        await this.notifications.create(f.follower_id, 'room_live', { roomId: room.id, hostId, title: dto.title });
      }
    }

    return this.serializeRoom({ ...room, host_username: null, host_display_name: null, listener_count: isImmediate ? 1 : 0 });
  }

  // The people and groups this person can invite into a room.
  async invitable(userId: string) {
    const [groups, people] = await Promise.all([
      this.db.query(
        `select g.id, g.name, (select count(*)::int from group_members gm where gm.group_id = g.id) as "memberCount"
         from groups g join group_members mine on mine.group_id = g.id and mine.user_id = $1
         where g.deleted_at is null
           and exists (select 1 from group_members other where other.group_id = g.id and other.user_id <> $1)
         order by lower(g.name)`,
        [userId],
      ),
      this.db.query(
        `select u.id, u.username, u.display_name as "displayName", u.avatar_url as "avatarUrl"
         from users u where ${CAN_BE_INVITED}
         order by lower(u.display_name) limit 500`,
        [userId],
      ),
    ]);
    return { groups: groups.rows, people: people.rows };
  }

  async invite(roomId: string, actorId: string, dto: InviteToRoomDto) {
    await this.assertModerator(roomId, actorId);
    const room = await this.db.query('select status from live_rooms where id = $1', [roomId]);
    if (room.rows[0]?.status !== 'live') throw new ForbiddenException('This room has ended');
    // Choosing someone by name also lets them back in if they were removed earlier.
    if (dto.userIds?.length) {
      await this.db.query(
        'update room_participants set removed_by = null where room_id = $1 and user_id = any($2::uuid[]) and removed_by is not null',
        [roomId, dto.userIds],
      );
    }
    return { invited: (await this.sendInvitations(roomId, actorId, dto)).length };
  }

  // Notifies each person once per room, and returns who was notified.
  private async sendInvitations(roomId: string, actorId: string, dto: InviteToRoomDto): Promise<string[]> {
    if (!dto.userIds?.length && !dto.groupIds?.length) return [];
    const sent = await this.db.query(
      `insert into notifications (user_id, type, payload)
       select u.id, 'room_invited', jsonb_build_object(
                'roomId', lr.id, 'title', lr.title, 'invitedBy', $1::uuid,
                'invitedByName', (select display_name from users where id = $1))
       from users u join live_rooms lr on lr.id = $2
       where ${CAN_BE_INVITED}
         and (u.id = any($3::uuid[]) or exists (
               select 1 from group_members gm
               join group_members mine on mine.group_id = gm.group_id and mine.user_id = $1
               where gm.group_id = any($4::uuid[]) and gm.user_id = u.id))
         and not exists (select 1 from notifications n
               where n.user_id = u.id and n.type = 'room_invited' and n.payload->>'roomId' = lr.id::text)
       returning user_id`,
      [actorId, roomId, dto.userIds ?? [], dto.groupIds ?? []],
    );
    return sent.rows.map((row) => row.user_id);
  }

  async startScheduled(roomId: string, hostId: string) {
    const room = await this.assertHost(roomId, hostId);
    if (room.status !== 'scheduled') throw new ForbiddenException('Room is not in scheduled state');

    await this.sfu.createRoom(room.sfu_room_name);
    await this.db.query(
      `update live_rooms set status = 'live', started_at = now(), updated_at = now() where id = $1`,
      [roomId],
    );
    await this.upsertParticipant(roomId, hostId, 'host', false);
    await this.logEvent(roomId, hostId, undefined, 'joined', { role: 'host' });
    return this.getRoom(roomId);
  }

  async getRoom(roomId: string) {
    const result = await this.db.query(
      `select lr.*, u.username as host_username, u.display_name as host_display_name
       from live_rooms lr join users u on u.id = lr.host_id where lr.id = $1`,
      [roomId],
    );
    if (!result.rowCount) throw new NotFoundException('Room not found');

    const participants = await this.db.query(
      `select rp.*, u.username, u.display_name, u.avatar_url
       from room_participants rp join users u on u.id = rp.user_id
       where rp.room_id = $1 and rp.left_at is null
       order by (rp.role = 'host') desc, (rp.role = 'co_host') desc, (rp.role = 'speaker') desc, rp.joined_at asc`,
      [roomId],
    );

    return {
      ...this.serializeRoom({ ...result.rows[0], listener_count: participants.rowCount }),
      participants: participants.rows.map((p) => ({
        userId: p.user_id, username: p.username, displayName: p.display_name,
        avatarUrl: p.avatar_url, role: p.role, handRaised: p.hand_raised, muted: p.muted,
      })),
    };
  }

  // A listener joining gets a subscribe-only token; hosts/co-hosts/speakers get
  // publish rights. The role stored server-side — never a client-supplied field —
  // decides which token is minted.
  async joinAndGetToken(roomId: string, userId: string, username: string) {
    const room = await this.db.query('select * from live_rooms where id = $1', [roomId]);
    if (!room.rowCount) throw new NotFoundException('Room not found');
    if (room.rows[0].status !== 'live') throw new ForbiddenException('Room is not live');

    const existing = await this.db.query(
      'select role, removed_by from room_participants where room_id = $1 and user_id = $2', [roomId, userId],
    );
    if (existing.rows[0]?.removed_by) throw new ForbiddenException('The host removed you from this room');
    const role = existing.rows[0]?.role ?? 'listener';
    await this.upsertParticipant(roomId, userId, role, role === 'listener');
    if (role === 'host') await this.db.query('update live_rooms set host_left_at = null where id = $1', [roomId]);
    await this.logEvent(roomId, userId, undefined, 'joined', { role });

    const canPublish = role === 'host' || role === 'co_host' || role === 'speaker';
    const token = await this.sfu.createToken(room.rows[0].sfu_room_name, userId, username, canPublish);
    return { token, sfuUrl: process.env.LIVEKIT_URL, role };
  }

  async raiseHand(roomId: string, userId: string) {
    await this.db.query(
      `update room_participants set hand_raised = true where room_id = $1 and user_id = $2`,
      [roomId, userId],
    );
    await this.logEvent(roomId, userId, undefined, 'hand_raised', {});
    return { success: true };
  }

  // Only a host/co-host may promote a hand-raised listener to speaker, or demote a
  // speaker back to listener. Checked against the DB, never trusted from the client.
  async changeRole(roomId: string, actorId: string, dto: RoomRoleChangeDto) {
    await this.assertModerator(roomId, actorId);
    const room = await this.db.query('select sfu_room_name from live_rooms where id = $1', [roomId]);

    await this.db.query(
      `update room_participants set role = $3, hand_raised = false, muted = ($3 = 'listener')
       where room_id = $1 and user_id = $2`,
      [roomId, dto.targetUserId, dto.role],
    );
    await this.logEvent(roomId, actorId, dto.targetUserId, 'promoted', { role: dto.role });

    // The person is already connected with a token minted for their old role, so
    // the audio server has to be told too. Without this a promoted listener could
    // never speak, and a demoted speaker could keep talking.
    try {
      await this.sfu.setCanPublish(room.rows[0].sfu_room_name, dto.targetUserId, dto.role !== 'listener');
    } catch (err: any) {
      // Not connected right now: their next token is minted from the saved role.
      if (!isNotFound(err)) throw err;
    }
    return { success: true };
  }

  async removeParticipant(roomId: string, actorId: string, targetUserId: string, reason?: string) {
    await this.assertModerator(roomId, actorId);
    const room = await this.db.query('select sfu_room_name from live_rooms where id = $1', [roomId]);

    await this.db.query(
      `update room_participants set left_at = now(), removed_by = $3 where room_id = $1 and user_id = $2`,
      [roomId, targetUserId, actorId],
    );
    await this.logEvent(roomId, actorId, targetUserId, 'removed', { reason });
    await this.sfu.removeParticipant(room.rows[0].sfu_room_name, targetUserId);
    return { success: true };
  }

  async endRoom(roomId: string, hostId: string) {
    const room = await this.assertHost(roomId, hostId);
    await this.closeRoom(room);
    return { success: true };
  }

  // Called when someone's connection to the app server drops: they closed the
  // app, lost signal, or just moved to another screen. The room waits for a host
  // to come back; tidyRooms ends it if they don't.
  async handleParticipantDisconnect(roomId: string, userId: string) {
    const participant = await this.db.query(
      `update room_participants set left_at = now()
       where room_id = $1 and user_id = $2 and left_at is null returning role`,
      [roomId, userId],
    );
    if (participant.rows[0]?.role === 'host') {
      await this.db.query(
        `update live_rooms set host_left_at = now() where id = $1 and status = 'live' and host_left_at is null`,
        [roomId],
      );
    }
  }

  // The other half: they are back, on the same or a new connection.
  async handleParticipantReturn(roomId: string, userId: string) {
    const participant = await this.db.query(
      `update room_participants set left_at = null
       where room_id = $1 and user_id = $2 and removed_by is null returning role`,
      [roomId, userId],
    );
    if (participant.rows[0]?.role === 'host') {
      await this.db.query('update live_rooms set host_left_at = null where id = $1', [roomId]);
    }
  }

  // Compares every live room with who is really connected to its audio. Ends
  // rooms whose host has been gone too long, and rooms that have run too long.
  // The audio server is the judge because it still knows after this server
  // restarts, and because people keep listening while they use other screens.
  async tidyRooms() {
    if (Date.now() - this.lastTidy < 30_000) return;
    this.lastTidy = Date.now();

    const rooms = await this.db.query(
      `select id, sfu_room_name, host_id, host_left_at,
              started_at < now() - ${LONGEST_ROOM} as too_long,
              host_left_at < now() - ${HOST_GRACE} as host_gone
       from live_rooms where status = 'live'`,
    );
    for (const room of rooms.rows) {
      try {
        await this.tidyRoom(room);
      } catch (err) {
        this.logger.warn(`Could not tidy room ${room.id}: ${err}`);
      }
    }
  }

  private async tidyRoom(room: any) {
    if (room.too_long) return this.closeRoom(room);

    const connected = await this.sfu.listParticipantIds(room.sfu_room_name);
    if (connected.length) {
      await this.db.query(
        `update room_participants set left_at = null
         where room_id = $1 and user_id::text = any($2) and left_at is not null and removed_by is null`,
        [room.id, connected],
      );
      const suspended = await this.db.query(
        'select id from users where id::text = any($1) and suspended_at is not null', [connected],
      );
      for (const person of suspended.rows) {
        if (person.id === room.host_id) return this.closeRoom(room);
        await this.sfu.removeParticipant(room.sfu_room_name, person.id);
      }
    }

    if (connected.includes(room.host_id)) {
      if (room.host_left_at) await this.db.query('update live_rooms set host_left_at = null where id = $1', [room.id]);
    } else if (!room.host_left_at) {
      await this.db.query('update live_rooms set host_left_at = now() where id = $1 and host_left_at is null', [room.id]);
    } else if (room.host_gone) {
      await this.closeRoom(room);
    }
  }

  private async closeRoom(room: { id: string; sfu_room_name: string }) {
    await this.db.query(
      `update live_rooms set status = 'ended', ended_at = now(), updated_at = now() where id = $1 and status <> 'ended'`,
      [room.id],
    );
    await this.db.query('update room_participants set left_at = now() where room_id = $1 and left_at is null', [room.id]);
    await this.sfu.endRoom(room.sfu_room_name);
  }

  private async upsertParticipant(roomId: string, userId: string, role: string, muted: boolean) {
    await this.db.query(
      `insert into room_participants (room_id, user_id, role, muted)
       values ($1, $2, $3, $4)
       on conflict (room_id, user_id)
       do update set role = excluded.role, muted = excluded.muted, left_at = null`,
      [roomId, userId, role, muted],
    );
  }

  private async logEvent(roomId: string, actorId: string | undefined, targetUserId: string | undefined, eventType: string, metadata: object) {
    await this.db.query(
      `insert into room_events (room_id, actor_id, target_user_id, event_type, metadata)
       values ($1, $2, $3, $4, $5)`,
      [roomId, actorId ?? null, targetUserId ?? null, eventType, JSON.stringify(metadata)],
    );
  }

  private async assertHost(roomId: string, userId: string) {
    const result = await this.db.query('select * from live_rooms where id = $1', [roomId]);
    if (!result.rowCount) throw new NotFoundException('Room not found');
    if (result.rows[0].host_id !== userId) throw new ForbiddenException('Only the host can do this');
    return result.rows[0];
  }

  private async assertModerator(roomId: string, userId: string) {
    const result = await this.db.query(
      `select role from room_participants where room_id = $1 and user_id = $2`, [roomId, userId],
    );
    const role = result.rows[0]?.role;
    if (role !== 'host' && role !== 'co_host') throw new ForbiddenException('Host/co-host only');
  }

  private serializeRoom(row: any) {
    return {
      id: row.id,
      title: row.title,
      topic: row.topic,
      status: row.status,
      host: { id: row.host_id, username: row.host_username, displayName: row.host_display_name },
      groupId: row.group_id,
      listenerCount: Number(row.listener_count ?? 0),
      startedAt: row.started_at,
      scheduledFor: row.scheduled_for,
      recurringRule: row.recurring_rule,
      hostAway: row.status === 'live' && Boolean(row.host_left_at),
    };
  }
}
