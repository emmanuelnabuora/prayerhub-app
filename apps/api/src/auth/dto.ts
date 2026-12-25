import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail() email: string;
  @IsString() @MinLength(8) @MaxLength(200) password: string;
  @IsString() username: string;
  @IsString() displayName: string;
  @IsOptional() @IsString() timezone?: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MaxLength(200) password: string;
}

export class ForgotPasswordDto {
  @IsEmail() email: string;
}

export class ResetPasswordDto {
  @IsEmail() email: string;
  @Matches(/^\d{6}$/, { message: 'The code is 6 digits' }) code: string;
  @IsString() @MinLength(8, { message: 'Use at least 8 characters for your password' }) @MaxLength(200) newPassword: string;
}

export class ChangePasswordDto {
  @IsString() @MaxLength(200) currentPassword: string;
  @IsString() @MinLength(8, { message: 'Use at least 8 characters for your password' }) @MaxLength(200) newPassword: string;
}

export class RefreshDto {
  @IsString() refreshToken: string;
}
export class GoogleSignInDto {
  @IsString() idToken: string;
}
