import { IsDateString, IsIn, IsOptional, IsUUID, Matches } from 'class-validator';

// How long each plan is. The words for each day are in apps/mobile/src/config/challenges.ts.
export const PLANS: Record<string, number> = { fast21: 21 };

export class StartChallengeDto {
  @IsIn(Object.keys(PLANS)) plan: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString() startDate: string;
  @IsOptional() @IsUUID() groupId?: string; // leave out to pray on your own
}
