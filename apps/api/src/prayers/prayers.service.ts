import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { notBlocked } from '../common/block-filter';
import { CreatePrayerRequestDto, UpdatePrayerRequestDto, CreateCommentDto, AnswerPrayerDto } from './dto';
import { EmbeddingIndexerService } from '../embeddings/embedding-indexer.service';

// Visibility is enforced here, at the query layer, in addition to any controller-level
// checks — a private request is never returned to anyone but its owner, regardless of
// what a future controller bug might allow through.
const VISIBILITY_CLAUSE = `
  (
    pr.visibility = 'public'
    or (pr.visibility = 'private' and pr.user_id = $1)
    or (pr.visibility = 'followers' and exists (
          select 1 from follows f where f.follower_id = $1 and f.followee_id = pr.user_id))
    or (pr.visibility = 'group' and pr.group_id is not null and exists (
          select 1 from group_members gm where gm.group_id = pr.group_id and gm.user_id = $1))
    or pr.user_id = $1
  )
  and ${notBlocked('$1', 'pr.user_id')}
`;

// What each card shows: totals, and what this viewer ($1) has already done.
// Likes are stored as the 'encourage' interaction.
const COUNTS_AND_VIEWER = `
  (select count(*) from prayer_interactions pi where pi.prayer_request_id = pr.id and pi.type = 'prayed') as prayed_count,
  (select count(*) from prayer_interactions pi where pi.prayer_request_id = pr.id and pi.type = 'encourage') as like_count,
  (select count(*) from prayer_comments c where c.prayer_request_id = pr.id and c.deleted_at is null
     and ${notBlocked('$1', 'c.user_id')}) as comment_count,
  exists(select 1 from prayer_interactions pi
     where pi.prayer_request_id = pr.id and pi.type = 'prayed' and pi.user_id = $1) as viewer_has_prayed,
  exists(select 1 from prayer_interactions pi
     where pi.prayer_request_id = pr.id and pi.type = 'encourage' and pi.user_id = $1) as viewer_has_liked,
  exists(select 1 from follows f where f.follower_id = $1 and f.followee_id = pr.user_id) as viewer_follows
`;

@Injectable()
export class PrayersService {
  constructor(
    @Inject(PG_POOL) private readonly db: Pool,
    private readonly embeddingIndexer: EmbeddingIndexerService,
  ) {}

  async create(userId: string, dto: CreatePrayerRequestDto) {
    if (dto.groupId) {
      const membership = await this.db.query(
        'select 1 from group_members where group_id = $1 and user_id = $2',
        [dto.groupId, userId],
      );
      if (!membership.rowCount) throw new ForbiddenException('Not a member of that group');
    }

    const result = await this.db.query(
      `insert into prayer_requests (user_id, group_id, title, description, category,
                                     visibility, is_anonymous, image_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning *`,
      [userId, dto.groupId ?? null, dto.title, dto.description, dto.category ?? null,
       dto.visibility, dto.isAnonymous ?? false, dto.imageUrl ?? null],
    );
    const created = result.rows[0];

    // Fire-and-forget — see embeddings/embedding-indexer.service.ts for why a
    // slow/failed embedding call never blocks or fails prayer request creation.
    this.embeddingIndexer.indexPrayerRequest(created.id, `${dto.title}\n${dto.description}`).catch(() => undefined);

    return this.serialize(created, userId);
  }

  // Everything this person can see, or only what was shared in one group, or only
  // what one person has posted. Anonymous requests are left out of a person's list,
  // since appearing there would give away who wrote them.
  async feed(userId: string, page = 1, limit = 20, only: { groupId?: string; authorId?: string } = {}) {
    const offset = (page - 1) * limit;
    const result = await this.db.query(
      `select pr.*, u.username, u.display_name, u.avatar_url,
              ${COUNTS_AND_VIEWER}
       from prayer_requests pr
       join users u on u.id = pr.user_id
       where pr.deleted_at is null and ${VISIBILITY_CLAUSE}
         and ($4::uuid is null or pr.group_id = $4)
         and ($5::uuid is null or (pr.user_id = $5 and (not pr.is_anonymous or pr.user_id = $1)))
       order by pr.created_at desc, pr.id desc
       limit $2 offset $3`,
      [userId, limit, offset, only.groupId ?? null, only.authorId ?? null],
    );
    return result.rows.map((row) => this.serialize(row, userId));
  }

  // A few recent requests for Home: ones nobody has prayed for come first.
  async needingPrayer(userId: string, limit = 3) {
    const result = await this.db.query(
      `select * from (
         select pr.*, u.username, u.display_name, u.avatar_url,
                ${COUNTS_AND_VIEWER}
         from prayer_requests pr
         join users u on u.id = pr.user_id
         where pr.deleted_at is null and pr.answered_at is null and pr.user_id <> $1 and pr.created_at > now() - interval '60 days'
           and ${VISIBILITY_CLAUSE}
       ) waiting
       where not viewer_has_prayed
       order by (prayed_count = 0) desc, created_at desc
       limit $2`,
      [userId, limit],
    );
    return result.rows.map((row) => this.serialize(row, userId));
  }

  async findOne(id: string, userId: string) {
    const result = await this.db.query(
      `select pr.*, u.username, u.display_name, u.avatar_url,
              ${COUNTS_AND_VIEWER}
       from prayer_requests pr
       join users u on u.id = pr.user_id
       where pr.id = $2 and pr.deleted_at is null and ${VISIBILITY_CLAUSE}`,
      [userId, id],
    );
    if (!result.rowCount) throw new NotFoundException('Prayer request not found or not visible');
    return this.serialize(result.rows[0], userId);
  }

  async update(id: string, userId: string, dto: UpdatePrayerRequestDto) {
    const existing = await this.db.query(
      'select user_id from prayer_requests where id = $1 and deleted_at is null', [id],
    );
    if (!existing.rowCount) throw new NotFoundException('Prayer request not found');
    if (existing.rows[0].user_id !== userId) throw new ForbiddenException('Not the owner');

    await this.db.query(
      `update prayer_requests set
         title = coalesce($2, title),
         description = coalesce($3, description),
         visibility = coalesce($4, visibility),
         updated_at = now()
       where id = $1`,
      [id, dto.title, dto.description, dto.visibility],
    );
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string) {
    const existing = await this.db.query(
      'select user_id from prayer_requests where id = $1 and deleted_at is null', [id],
    );
    if (!existing.rowCount) throw new NotFoundException('Prayer request not found');
    if (existing.rows[0].user_id !== userId) throw new ForbiddenException('Not the owner');

    await this.db.query('update prayer_requests set deleted_at = now() where id = $1', [id]);
    return { success: true };
  }

  // Idempotent per user — tapping "I Prayed" twice does not inflate the count, per the
  // unique(prayer_request_id, user_id, type) constraint in the schema.
  async markPrayed(id: string, userId: string) {
    await this.findOne(id, userId); // ensures visibility before allowing the interaction
    if (await this.interact(id, userId, 'prayed')) await this.notifyOwner(id, userId, 'prayer_received');
    return this.findOne(id, userId);
  }

  // The person who asked says what happened, and everyone who prayed hears about it.
  async markAnswered(id: string, userId: string, dto: AnswerPrayerDto) {
    const note = dto.note?.trim() || null;
    if (dto.shareTestimony && (await this.findOne(id, userId)).isAnonymous) {
      // A testimony always carries the author's name.
      throw new BadRequestException('An anonymous request cannot be shared as a testimony');
    }
    const result = await this.db.query(
      `update prayer_requests set answered_at = coalesce(answered_at, now()), answer_note = $3, updated_at = now()
       where id = $1 and user_id = $2 and deleted_at is null returning title`,
      [id, userId, note],
    );
    if (!result.rowCount) throw new NotFoundException('Prayer request not found');
    const { title } = result.rows[0];

    if (dto.shareTestimony) {
      await this.db.query(
        `insert into testimonies (user_id, category, body, media_type) values ($1, 'Answered Prayer', $2, 'text')`,
        [userId, note ? `${title}\n${note}` : title],
      );
    }
    // Once per person, even if it is undone and marked again.
    await this.db.query(
      `insert into notifications (user_id, type, payload)
       select pi.user_id, 'prayer_answered', jsonb_build_object('prayerRequestId', pr.id, 'title', pr.title)
       from prayer_requests pr
       join prayer_interactions pi on pi.prayer_request_id = pr.id and pi.type = 'prayed'
       where pr.id = $1 and pi.user_id <> pr.user_id and pr.visibility <> 'private'
         and ${notBlocked('pi.user_id', 'pr.user_id')}
         and not exists (select 1 from notifications n where n.user_id = pi.user_id and n.type = 'prayer_answered'
           and n.payload->>'prayerRequestId' = pr.id::text)`,
      [id],
    );
    return this.findOne(id, userId);
  }

  async unmarkAnswered(id: string, userId: string) {
    const result = await this.db.query(
      'update prayer_requests set answered_at = null, answer_note = null where id = $1 and user_id = $2 and deleted_at is null',
      [id, userId],
    );
    if (!result.rowCount) throw new NotFoundException('Prayer request not found');
    return this.findOne(id, userId);
  }

  async like(id: string, userId: string) {
    await this.findOne(id, userId);
    if (await this.interact(id, userId, 'encourage')) await this.notifyOwner(id, userId, 'prayer_liked');
    return this.findOne(id, userId);
  }

  async unlike(id: string, userId: string) {
    await this.db.query(
      `delete from prayer_interactions where prayer_request_id = $1 and user_id = $2 and type = 'encourage'`,
      [id, userId],
    );
    return this.findOne(id, userId);
  }

  // Returns false if this person had already done it.
  private async interact(id: string, userId: string, type: 'prayed' | 'encourage'): Promise<boolean> {
    const result = await this.db.query(
      `insert into prayer_interactions (prayer_request_id, user_id, type) values ($1, $2, $3)
       on conflict (prayer_request_id, user_id, type) do nothing`,
      [id, userId, type],
    );
    return !!result.rowCount;
  }

  // Tells the author, unless they did it themselves. Unliking and liking again
  // stays quiet; every new comment counts.
  private async notifyOwner(id: string, fromUserId: string, type: 'prayer_received' | 'prayer_liked' | 'prayer_comment') {
    await this.db.query(
      `insert into notifications (user_id, type, payload)
       select pr.user_id, $3::text, jsonb_build_object('prayerRequestId', pr.id, 'prayedBy', u.id, 'fromName', u.display_name)
       from prayer_requests pr join users u on u.id = $2
       where pr.id = $1 and pr.user_id <> $2
         and ($3::text = 'prayer_comment' or not exists (
           select 1 from notifications n where n.user_id = pr.user_id and n.type = $3::text
             and n.payload->>'prayerRequestId' = pr.id::text and n.payload->>'prayedBy' = u.id::text))`,
      [id, fromUserId, type],
    );
  }

  async listComments(id: string, userId: string) {
    await this.findOne(id, userId);
    const result = await this.db.query(
      `select c.*, u.username, u.display_name, u.avatar_url,
              pr.user_id as owner_id, (pr.is_anonymous and c.user_id = pr.user_id) as by_anonymous_owner
       from prayer_comments c
       join users u on u.id = c.user_id
       join prayer_requests pr on pr.id = c.prayer_request_id
       where c.prayer_request_id = $1 and c.deleted_at is null and ${notBlocked('$2', 'c.user_id')}
       order by c.created_at asc
       limit 500`,
      [id, userId],
    );
    return result.rows.map((row) => this.serializeComment(row, userId));
  }

  async addComment(id: string, userId: string, dto: CreateCommentDto) {
    await this.findOne(id, userId);
    const result = await this.db.query(
      `with added as (
         insert into prayer_comments (prayer_request_id, user_id, body) values ($1, $2, $3) returning *
       )
       select c.*, u.username, u.display_name, u.avatar_url, pr.user_id as owner_id, false as by_anonymous_owner
       from added c join users u on u.id = c.user_id join prayer_requests pr on pr.id = c.prayer_request_id`,
      [id, userId, dto.body.trim()],
    );
    await this.notifyOwner(id, userId, 'prayer_comment');
    return this.serializeComment(result.rows[0], userId);
  }

  // Your own comment, or any comment on your own request.
  async removeComment(id: string, commentId: string, userId: string) {
    const result = await this.db.query(
      `update prayer_comments c set deleted_at = now()
       from prayer_requests pr
       where c.id = $2 and c.prayer_request_id = $1 and pr.id = $1 and c.deleted_at is null
         and (c.user_id = $3 or pr.user_id = $3)`,
      [id, commentId, userId],
    );
    if (!result.rowCount) throw new NotFoundException('That comment was already removed, or is not yours to remove');
    return { success: true };
  }

  private serializeComment(row: any, viewerId: string) {
    // Someone who asked for prayer anonymously must stay anonymous when they reply.
    const hidden = row.by_anonymous_owner && row.user_id !== viewerId;
    return {
      id: row.id,
      body: row.body,
      createdAt: row.created_at,
      byAuthor: row.user_id === row.owner_id,
      canDelete: viewerId === row.user_id || viewerId === row.owner_id,
      author: hidden
        ? { anonymous: true }
        : { id: row.user_id, username: row.username, displayName: row.display_name, avatarUrl: row.avatar_url },
    };
  }

  private serialize(row: any, viewerId: string) {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      visibility: row.visibility,
      groupId: row.group_id,
      // Anonymous requests hide author identity from everyone except the owner viewing
      // their own request.
      author: row.is_anonymous && row.user_id !== viewerId
        ? { anonymous: true }
        : { id: row.user_id, username: row.username, displayName: row.display_name, avatarUrl: row.avatar_url, viewerFollows: Boolean(row.viewer_follows) },
      imageUrl: row.image_url,
      prayedCount: Number(row.prayed_count ?? 0),
      viewerHasPrayed: Boolean(row.viewer_has_prayed),
      likeCount: Number(row.like_count ?? 0),
      viewerHasLiked: Boolean(row.viewer_has_liked),
      commentCount: Number(row.comment_count ?? 0),
      answeredAt: row.answered_at ?? null,
      answerNote: row.answer_note ?? null,
      // Only the person who wrote it needs reminding.
      ...(row.is_anonymous && row.user_id === viewerId ? { isAnonymous: true } : {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
