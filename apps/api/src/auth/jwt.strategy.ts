import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';

const CHECK_EVERY_MS = 30_000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  // When each person's account was last confirmed to be in good standing.
  private readonly checked = new Map<string, number>();

  constructor(@Inject(PG_POOL) private readonly db: Pool) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET,
    });
  }

  // A signed token stays valid until it expires, so suspended and deleted
  // accounts are checked here too: they are shut out within 30 seconds.
  async validate(payload: { sub: string; username: string; email: string }) {
    const last = this.checked.get(payload.sub) ?? 0;
    if (Date.now() - last > CHECK_EVERY_MS) {
      const result = await this.db.query(
        'select 1 from users where id = $1 and deleted_at is null and suspended_at is null',
        [payload.sub],
      );
      if (!result.rowCount) throw new UnauthorizedException('This account is not active');
      if (this.checked.size > 10_000) this.checked.clear();
      this.checked.set(payload.sub, Date.now());
    }
    return { userId: payload.sub, username: payload.username, email: payload.email };
  }
}
