import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';

// Counts failed sign-ins and code requests in the database, so the limits hold
// across every copy of this server. Emails and addresses are stored scrambled.
@Injectable()
export class AttemptLimiter {
  constructor(@Inject(PG_POOL) private readonly db: Pool) {}

  async check(key: string, max: number, minutes: number) {
    const result = await this.db.query(
      `select count(*)::int as count from auth_attempts where key = $1 and at > now() - make_interval(mins => $2)`,
      [scramble(key), minutes],
    );
    if (result.rows[0].count >= max) {
      const wait = minutes >= 60 ? 'an hour' : `${minutes} minutes`;
      throw new HttpException(`Too many tries. Please wait ${wait} and try again.`, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async record(...keys: string[]) {
    await this.db.query('insert into auth_attempts (key) select unnest($1::text[])', [keys.map(scramble)]);
    await this.db.query(`delete from auth_attempts where at < now() - interval '1 day'`);
  }

  async clear(...keys: string[]) {
    await this.db.query('delete from auth_attempts where key = any($1::text[])', [keys.map(scramble)]);
  }
}

const scramble = (key: string) => createHash('sha256').update(key).digest('hex');
