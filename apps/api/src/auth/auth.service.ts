import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { RegisterDto, LoginDto } from './dto';
import { isReservedUsername } from '../common/username';
import { OAuth2Client } from 'google-auth-library';

export const SUSPENDED_MESSAGE =
  'This account has been suspended. If you think this is a mistake, email gigapptechnologies@gmail.com.';

// Auth against the `users` / `sessions` tables defined in migrations/0001_init.sql.
// Access tokens are short-lived JWTs; refresh tokens are opaque, stored hashed, and
// rotated on every use (see /auth/refresh) so a leaked refresh token has a single use.
@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client(process.env.GOOGLE_OAUTH_CLIENT_ID);

  constructor(
    @Inject(PG_POOL) private readonly db: Pool,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.db.query('select id from users where email = $1', [dto.email]);
    if (existing.rowCount) throw new ConflictException('Email already registered');

    if (isReservedUsername(dto.username)) throw new BadRequestException('That username is not available');
    const taken = await this.db.query('select 1 from users where lower(username) = lower($1)', [dto.username]);
    if (taken.rowCount) throw new ConflictException('That username is already taken');

    const passwordHash = await argon2.hash(dto.password);
    const result = await this.db.query(
      `insert into users (email, password_hash, username, display_name, timezone)
       values ($1, $2, $3, $4, $5) returning id, email, username, display_name`,
      [dto.email, passwordHash, dto.username, dto.displayName, dto.timezone ?? null],
    );
    const user = result.rows[0];

    await this.db.query(
      `insert into user_roles (user_id, role_id, scope_type)
       select $1, id, 'platform' from roles where key = 'member'`,
      [user.id],
    );

    return this.issueTokens(user.id, dto.username, user.email);
  }

  async login(dto: LoginDto) {
    const result = await this.db.query(
      'select id, email, username, password_hash, suspended_at from users where email = $1 and deleted_at is null',
      [dto.email],
    );
    const user = result.rows[0];
    if (!user || !user.password_hash) throw new UnauthorizedException('Invalid credentials');

    const valid = await argon2.verify(user.password_hash, dto.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    // Only said after the right password, so nobody else can check an account.
    if (user.suspended_at) throw new ForbiddenException(SUSPENDED_MESSAGE);

    return this.issueTokens(user.id, user.username, user.email);
  }


  // Verifies the ID token Google's SDK gave the mobile app, rather than trusting
  // whatever the client claims — the token's signature and audience (our own
  // Client ID) are checked against Google's public keys before we touch the DB.
  async googleSignIn(idToken: string) {
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_OAUTH_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) throw new UnauthorizedException('Invalid Google token');

    const existingIdentity = await this.db.query(
      `select u.id, u.username, u.email, u.suspended_at, u.deleted_at from oauth_identities oi
       join users u on u.id = oi.user_id
       where oi.provider = 'google' and oi.provider_user_id = $1`,
      [payload.sub],
    );
    if (existingIdentity.rowCount) {
      const user = existingIdentity.rows[0];
      if (user.deleted_at) throw new UnauthorizedException('Invalid credentials');
      if (user.suspended_at) throw new ForbiddenException(SUSPENDED_MESSAGE);
      return this.issueTokens(user.id, user.username, user.email);
    }

    const existingUser = await this.db.query(
      'select id, username, email, suspended_at from users where email = $1 and deleted_at is null',
      [payload.email],
    );
    let user;
    if (existingUser.rowCount) {
      user = existingUser.rows[0];
      if (user.suspended_at) throw new ForbiddenException(SUSPENDED_MESSAGE);
    } else {
      const baseUsername = payload.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
      const uniqueUsername = `${baseUsername}${Math.floor(Math.random() * 10000)}`;
      const created = await this.db.query(
        `insert into users (email, username, display_name)
         values ($1, $2, $3) returning id, username, email`,
        [payload.email, uniqueUsername, payload.name ?? baseUsername],
      );
      user = created.rows[0];
      await this.db.query(
        `insert into user_roles (user_id, role_id, scope_type)
         select $1, id, 'platform' from roles where key = 'member'`,
        [user.id],
      );
    }

    await this.db.query(
      `insert into oauth_identities (user_id, provider, provider_user_id) values ($1, 'google', $2)`,
      [user.id, payload.sub],
    );
    return this.issueTokens(user.id, user.username, user.email);
  }
  async refresh(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const result = await this.db.query(
      `select s.id, s.user_id, u.username, u.email from sessions s
       join users u on u.id = s.user_id
       where s.refresh_token_hash = $1 and s.revoked_at is null and s.expires_at > now()
         and u.deleted_at is null and u.suspended_at is null`,
      [tokenHash],
    );
    const session = result.rows[0];
    if (!session) throw new UnauthorizedException('Invalid or expired refresh token');

    await this.db.query('update sessions set revoked_at = now() where id = $1', [session.id]);
    return this.issueTokens(session.user_id, session.username, session.email);
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    await this.db.query(
      'update sessions set revoked_at = now() where user_id = $1 and refresh_token_hash = $2',
      [userId, tokenHash],
    );
    return { success: true };
  }

  private async issueTokens(userId: string, username: string, email: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, username, email },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: process.env.JWT_ACCESS_TTL ?? '15m' },
    );

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.db.query(
      `insert into sessions (user_id, refresh_token_hash, expires_at) values ($1, $2, $3)`,
      [userId, tokenHash, expiresAt],
    );

    return { accessToken, refreshToken, expiresIn: 900 };
  }

  private hashToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
