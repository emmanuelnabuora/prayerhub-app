import { Injectable } from '@nestjs/common';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';

export function isNotFound(err: any): boolean {
  return err?.code === 'not_found' || err?.status === 404;
}

// Thin wrapper around the LiveKit server SDK, isolated behind an interface so a
// different managed SFU (Agora, 100ms) can be swapped in without touching
// LiveRoomsService — see docs/02-ARCHITECTURE.md section 3 for why we chose a
// managed SFU over building one.
@Injectable()
export class SfuProvider {
  private client: RoomServiceClient;

  constructor() {
    this.client = new RoomServiceClient(
      process.env.LIVEKIT_URL!,
      process.env.LIVEKIT_API_KEY!,
      process.env.LIVEKIT_API_SECRET!,
    );
  }

  async createRoom(name: string) {
    return this.client.createRoom({ name, emptyTimeout: 60 * 30, maxParticipants: 500 });
  }

  // Scoped, short-lived token: only grants publish (mic) rights for hosts/co-hosts/
  // speakers; listeners get subscribe-only. This is the server-authoritative
  // enforcement point — the client cannot upgrade its own role.
  async createToken(roomName: string, userId: string, username: string, canPublish: boolean) {
    const token = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
      identity: userId,
      name: username,
      ttl: '4h',
    });
    token.addGrant({ room: roomName, roomJoin: true, canPublish, canSubscribe: true });
    return token.toJwt();
  }

  // Changes a connected participant's mic rights in place. Taking the right away
  // also makes LiveKit unpublish whatever they were sending.
  async setCanPublish(roomName: string, userId: string, canPublish: boolean) {
    return this.client.updateParticipant(roomName, userId, {
      permission: { canPublish, canSubscribe: true, canPublishData: true },
    });
  }

  async removeParticipant(roomName: string, userId: string) {
    return this.client.removeParticipant(roomName, userId);
  }

  // Who is really connected to the audio right now. An unknown room has nobody in it.
  async listParticipantIds(roomName: string): Promise<string[]> {
    try {
      return (await this.client.listParticipants(roomName)).map((p) => p.identity);
    } catch (err) {
      if (isNotFound(err)) return [];
      throw err;
    }
  }

  // Fine to call for a room the audio server has already closed by itself.
  async endRoom(roomName: string) {
    try {
      await this.client.deleteRoom(roomName);
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
  }
}
