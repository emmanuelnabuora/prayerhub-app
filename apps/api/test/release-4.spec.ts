import { ForbiddenException, ConflictException } from '@nestjs/common';
import { LiveRoomsService } from '../src/live/live.service';
import { GroupsService, newInviteCode } from '../src/groups/groups.service';
import { UsersService } from '../src/users/users.service';

describe('tidying live rooms', () => {
  function makeService(room: any, connected: string[] | Error) {
    const db = { query: jest.fn(async (sql: string) => (sql.includes("where status = 'live'") ? { rows: [room], rowCount: 1 } : { rows: [], rowCount: 0 })) };
    const sfu = {
      endRoom: jest.fn(),
      listParticipantIds: jest.fn(async () => { if (connected instanceof Error) throw connected; return connected; }),
    };
    const service = new LiveRoomsService(db as any, sfu as any, { create: jest.fn() } as any);
    const ran = (text: string) => db.query.mock.calls.some(([sql]) => sql.includes(text));
    return { service, sfu, ran };
  }
  const room = { id: 'r', sfu_room_name: 'room-1', host_id: 'host', host_left_at: null, too_long: false, host_gone: null };

  it('keeps a room open while its host is still connected, however long ago they left the screen', async () => {
    const { service, sfu, ran } = makeService({ ...room, host_left_at: new Date(), host_gone: true }, ['host']);
    await service.tidyRooms();
    expect(sfu.endRoom).not.toHaveBeenCalled();
    expect(ran('set host_left_at = null')).toBe(true);
  });

  it('starts the clock when the host is missing, and ends the room once time is up', async () => {
    const first = makeService(room, ['listener']);
    await first.service.tidyRooms();
    expect(first.sfu.endRoom).not.toHaveBeenCalled();
    expect(first.ran('set host_left_at = now()')).toBe(true);

    const later = makeService({ ...room, host_left_at: new Date(), host_gone: true }, ['listener']);
    await later.service.tidyRooms();
    expect(later.sfu.endRoom).toHaveBeenCalledWith('room-1');
  });

  it('does not end a room just because the audio server cannot be reached', async () => {
    const { service, sfu } = makeService({ ...room, host_left_at: new Date(), host_gone: true }, new Error('timeout'));
    await service.tidyRooms();
    expect(sfu.endRoom).not.toHaveBeenCalled();
  });
});

describe('groups', () => {
  it('makes invite codes without letters that look alike', () => {
    for (let i = 0; i < 200; i++) expect(newInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{10}$/);
  });

  it('only lets a leader delete a group', async () => {
    const db = { query: jest.fn(async () => ({ rows: [{ role: 'moderator' }], rowCount: 1 })) };
    const service = new GroupsService(db as any, { create: jest.fn() } as any);
    await expect(service.remove('g', 'u')).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('usernames', () => {
  it('refuses a username someone else has, whatever the capitals', async () => {
    const db = { query: jest.fn(async () => ({ rows: [{}], rowCount: 1 })) };
    const service = new UsersService(db as any, { create: jest.fn() } as any);
    await expect(service.updateProfile('u', { username: 'Taken' })).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('joining groups', () => {
  it('needs an invite link for an invite-only group', async () => {
    const db = { query: jest.fn(async (sql: string) => (sql.includes('select name, visibility') ? { rows: [{ name: 'g', visibility: 'invite_only' }], rowCount: 1 } : { rows: [], rowCount: 0 })) };
    const service = new GroupsService(db as any, { create: jest.fn() } as any);
    await expect(service.join('g', 'u')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
