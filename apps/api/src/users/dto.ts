import { IsArray, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { AVATAR_VALUES } from '../common/avatars';
import { USERNAME_PATTERN, USERNAME_RULES } from '../common/username';

export class UpdateProfileDto {
  @IsOptional() @Matches(/\S/, { message: 'Please enter a name' }) @MaxLength(50) displayName?: string;
  @IsOptional() @Matches(USERNAME_PATTERN, { message: USERNAME_RULES }) username?: string;
  // Empty text goes back to the first letter of the person's name.
  @IsOptional() @IsIn(['', ...AVATAR_VALUES]) avatarUrl?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsArray() languages?: string[];
  @IsOptional() @IsString() churchAffiliation?: string;
  @IsOptional() @IsString() @MaxLength(300) bio?: string;
  @IsOptional() @IsArray() interests?: string[];
}
