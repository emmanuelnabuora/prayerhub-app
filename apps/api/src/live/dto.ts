import { ArrayMaxSize, IsArray, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// Who to invite: people one by one, whole groups, or both.
export class InviteToRoomDto {
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsUUID('all', { each: true }) userIds?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsUUID('all', { each: true }) groupIds?: string[];
}

export class CreateRoomDto extends InviteToRoomDto {
  @IsString() @MaxLength(120) title: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsUUID() groupId?: string;
  @IsOptional() @IsDateString() scheduledFor?: string;   // omit to start immediately
  @IsOptional() @IsString() recurringRule?: string;
}

export class RoomRoleChangeDto {
  @IsUUID() targetUserId: string;
  @IsIn(['co_host', 'speaker', 'listener']) role: 'co_host' | 'speaker' | 'listener';
}

export class RemoveParticipantDto {
  @IsUUID() targetUserId: string;
  @IsOptional() @IsString() reason?: string;
}

export class ReactionDto {
  @IsIn(['amen', 'pray_hands', 'heart', 'fire']) emoji: string;
}
