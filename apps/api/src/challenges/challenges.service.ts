import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { PLANS, StartChallengeDto } from './dto';

// $1 is always the person asking. Everyone in the group is part of its challenge.
const MINE = `(c.owner_id = $1 or exists (
  select 1 from group_members gm join groups live on live.id = gm.group_id and live.deleted_at is null
  where gm.group_id = c.group_id and gm.user_id = $1))`;

@Injectable()
export class ChallengesService {
  constructor(@Inject(PG_POOL) private readonly db: Pool) {}

  // Upcoming and current ones, and those that ended in the last week.
  async list(userId: string) {
    const result = await this.db.query(
      `select c.id, c.plan, c.days, to_char(c.start_date, 'YYYY-MM-DD') as "startDate",
              c.group_id as "groupId", g.name as "groupName",
              (c.owner_id is not null or me.role in ('leader', 'moderator')) as "canManage",
              array(select d.day from challenge_days d where d.challenge_id = c.id and d.user_id = $1 order by d.day) as "doneDays",
              (select coalesce(json_object_agg(t.day, t.people), '{}') from (
                 select d.day, count(*)::int as people from challenge_days d
                 where d.challenge_id = c.id and d.user_id <> $1 group by d.day) t) as "othersByDay"
       from challenges c
       left join groups g on g.id = c.group_id
       left join group_members me on me.group_id = c.group_id and me.user_id = $1
       where ${MINE} and c.start_date + c.days >= current_date - 7
       order by c.start_date, c.created_at`,
      [userId],
    );
    return result.rows;
  }

  async start(userId: string, dto: StartChallengeDto) {
    const days = PLANS[dto.plan];
    const wait = (Date.parse(dto.startDate) - Date.now()) / 86_400_000;
    // A church may already be a few days in when its leader sets this up.
    if (wait < -15 || wait > 61) throw new BadRequestException('Choose a start date in the next two months');
    if (dto.groupId) await this.assertLeads(dto.groupId, userId);

    const created = await this.db.query(
      `insert into challenges (plan, days, start_date, group_id, owner_id)
       select $1::text, $2::int, $3::date, $4::uuid, $5::uuid
       where not exists (
         select 1 from challenges c where (c.group_id = $4 or c.owner_id = $5) and c.start_date + c.days > current_date)
       returning id`,
      [dto.plan, days, dto.startDate, dto.groupId ?? null, dto.groupId ? null : userId],
    );
    if (!created.rowCount) {
      throw new ConflictException(dto.groupId ? 'This group already has a challenge' : 'You already have a challenge');
    }
    const id = created.rows[0].id;
    if (dto.groupId) {
      await this.db.query(
        `insert into notifications (user_id, type, payload)
         select gm.user_id, 'challenge_started', jsonb_build_object('challengeId', $1::text, 'groupId', g.id, 'groupName', g.name)
         from group_members gm join groups g on g.id = gm.group_id
         where gm.group_id = $2 and gm.user_id <> $3`,
        [id, dto.groupId, userId],
      );
    }
    return { id };
  }

  async markDay(id: string, userId: string, day: number) {
    // "+ 1" because it is already tomorrow in some countries.
    const result = await this.db.query(
      `insert into challenge_days (challenge_id, user_id, day)
       select c.id, $1, $3::int from challenges c
       where c.id = $2 and ${MINE} and $3::int between 1 and c.days and c.start_date + $3::int - 1 <= current_date + 1
       on conflict (challenge_id, user_id, day) do update set day = excluded.day
       returning day`,
      [userId, id, day],
    );
    if (!result.rowCount) throw new NotFoundException('That day is not open yet, or this challenge has ended');
    return { success: true };
  }

  async unmarkDay(id: string, userId: string, day: number) {
    await this.db.query('delete from challenge_days where challenge_id = $1 and user_id = $2 and day = $3', [id, userId, day]);
    return { success: true };
  }

  async remove(id: string, userId: string) {
    const found = await this.db.query(`select c.group_id from challenges c where c.id = $2 and ${MINE}`, [userId, id]);
    if (!found.rowCount) throw new NotFoundException('This challenge has already ended');
    if (found.rows[0].group_id) await this.assertLeads(found.rows[0].group_id, userId);
    await this.db.query('delete from challenges where id = $1', [id]);
    return { success: true };
  }

  private async assertLeads(groupId: string, userId: string) {
    const result = await this.db.query(
      `select 1 from group_members gm join groups g on g.id = gm.group_id and g.deleted_at is null
       where gm.group_id = $1 and gm.user_id = $2 and gm.role in ('leader', 'moderator')`,
      [groupId, userId],
    );
    if (!result.rowCount) throw new ForbiddenException("Only the group's leaders can do this");
  }
}
