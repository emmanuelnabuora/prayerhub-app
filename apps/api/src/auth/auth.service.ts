import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { AttemptLimiter } from './attempt-limiter';
import { MailService } from './mail.service';
import { RegisterDto, LoginDto, ResetPasswordDto, ChangePasswordDto } from './dto';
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
    private readonly attempts: AttemptLimiter,
    private readonly mail: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.db.query('select id from users where lower(email) = lower($1)', [dto.email]);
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

  async login(dto: LoginDto, ip: string) {
    const keys = { person: `login:${dto.email.toLowerCase()}:${ip}`, account: `login:${dto.email.toLowerCase()}`, place: `login-ip:${ip}` };
    // Wrong passwords only. The account's own limit is higher, so that a stranger
    // guessing somewhere else is stopped long before the real owner is.
    await this.attempts.check(keys.person, 8, 15);
    await this.attempts.check(keys.account, 50, 60);
    await this.attempts.check(keys.place, 100, 15);
    const wrong = async () => {
      await this.attempts.record(...Object.values(keys));
      return new UnauthorizedException('That email or password is not right');
    };

    const user = await this.findByEmail(dto.email);
    if (!user || !user.password_hash) throw await wrong();

    const valid = await argon2.verify(user.password_hash, dto.password);
    if (!valid) throw await wrong();
    // Only said after the right password, so nobody else can check an account.
    if (user.suspended_at) throw new ForbiddenException(SUSPENDED_MESSAGE);

    await this.attempts.clear(keys.person);
    return this.issueTokens(user.id, user.username, user.email);
  }

  // Emails a 6-digit code. Says the same thing whether or not the account exists.
  async forgotPassword(email: string, ip: string) {
    if (!this.mail.ready) {
      throw new ServiceUnavailableException('To reset your password, please email gigapptechnologies@gmail.com from the address on your account.');
    }
    const keys = [`forgot:${email.toLowerCase()}`, `forgot-ip:${ip}`];
    await this.attempts.check(keys[0], 5, 60);
    await this.attempts.check(keys[1], 40, 60);
    await this.attempts.record(...keys);

    const user = await this.findByEmail(email);
    if (user && !user.suspended_at) {
      const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
      await this.db.query(
        `insert into password_resets (user_id, code_hash, expires_at) values ($1, $2, now() + interval '15 minutes')
         on conflict (user_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0`,
        [user.id, this.hashCode(user.id, code)],
      );
      await this.mail.send(user.email, 'Your PrayerHub code', [
        `Your code to choose a new password is ${code}`,
        'It works for 15 minutes. Type it in the PrayerHub app, and never share it with anyone.',
        "If you didn't ask for this, you can ignore this email. Your password has not changed.",
      ]);
    }
    return { success: true };
  }

  async resetPassword(dto: ResetPasswordDto, ip: string) {
    const key = `reset-ip:${ip}`;
    await this.attempts.check(key, 60, 60);
    await this.attempts.record(key);

    const refused = new BadRequestException('That code is not right, or it has expired. You can ask for a new one.');
    const user = await this.findByEmail(dto.email);
    if (!user || user.suspended_at) throw refused;
    // Counted before it is compared, so guessing several at once doesn't help.
    const reset = await this.db.query(
      `update password_resets set tries = tries + 1
       where user_id = $1 and expires_at > now() and tries < 5 returning code_hash`,
      [user.id],
    );
    if (!reset.rowCount || reset.rows[0].code_hash !== this.hashCode(user.id, dto.code)) throw refused;
    const used = await this.db.query('delete from password_resets where user_id = $1 and code_hash = $2', [user.id, reset.rows[0].code_hash]);
    if (!used.rowCount) throw refused;

    const email = dto.email.toLowerCase();
    await this.attempts.clear(`login:${email}:${ip}`, `login:${email}`);
    return this.setPassword(user, dto.newPassword);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const key = `change:${userId}`;
    await this.attempts.check(key, 8, 15);
    const result = await this.db.query('select id, email, username, password_hash from users where id = $1 and deleted_at is null', [userId]);
    const user = result.rows[0];
    if (!user?.password_hash || !(await argon2.verify(user.password_hash, dto.currentPassword))) {
      await this.attempts.record(key);
      throw new BadRequestException('Your current password is not right');
    }
    return this.setPassword(user, dto.newPassword);
  }

  // Signs every phone out, then signs this one back in.
  private async setPassword(user: { id: string; username: string; email: string }, password: string) {
    await this.db.query('update users set password_hash = $2, updated_at = now() where id = $1', [user.id, await argon2.hash(password)]);
    await this.db.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null', [user.id]);
    return this.issueTokens(user.id, user.username, user.email);
  }

  // Capital letters in an email address don't matter.
  private async findByEmail(email: string) {
    const result = await this.db.query(
      `select id, email, username, password_hash, suspended_at from users
       where lower(email) = lower($1) and deleted_at is null order by (email = $1) desc limit 1`,
      [email],
    );
    return result.rows[0];
  }

  private hashCode(userId: string, code: string) {
    return crypto.createHmac('sha256', process.env.JWT_ACCESS_SECRET ?? '').update(`${userId}:${code}`).digest('hex');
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
