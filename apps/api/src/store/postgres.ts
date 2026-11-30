/** Implémentation PostgreSQL des dépôts. Requêtes 100 % paramétrées (aucune concaténation SQL). */
import type {
  FollowTarget,
  MatchChange,
  NotificationCategory,
  SubscriptionPreferences,
} from '@pf/domain';
import type pg from 'pg';
import type {
  DeliveryStatus,
  Installation,
  InstallationRepository,
  MatchRepository,
  MatchUpdate,
  Recipient,
  StoredMatch,
} from './types';

interface MatchRow {
  data: StoredMatch['match'];
  events: StoredMatch['events'];
  statistics: StoredMatch['statistics'];
  lineups: StoredMatch['lineups'];
  last_synced_at: Date;
  detail_synced_at: Date | null;
  finalized_at: Date | null;
}

const MATCH_COLUMNS =
  'data, events, statistics, lineups, last_synced_at, detail_synced_at, finalized_at';

function toStored(r: MatchRow): StoredMatch {
  return {
    match: r.data,
    events: r.events,
    statistics: r.statistics,
    lineups: r.lineups,
    lastSyncedAt: r.last_synced_at.toISOString(),
    detailSyncedAt: r.detail_synced_at?.toISOString() ?? null,
    finalizedAt: r.finalized_at?.toISOString() ?? null,
  };
}

export class PgMatchRepository implements MatchRepository {
  constructor(private readonly pool: pg.Pool) {}

  async getMatch(id: string) {
    const r = await this.pool.query<MatchRow>(
      `SELECT ${MATCH_COLUMNS} FROM matches WHERE id = $1`,
      [id],
    );
    return r.rows[0] ? toStored(r.rows[0]) : null;
  }

  async getMatches(ids: readonly string[]) {
    if (!ids.length) return [];
    const r = await this.pool.query<MatchRow>(
      `SELECT ${MATCH_COLUMNS} FROM matches WHERE id = ANY($1::text[])`,
      [ids],
    );
    return r.rows.map(toStored);
  }

  async listByKickoffRange(start: Date, end: Date) {
    const r = await this.pool.query<MatchRow>(
      `SELECT ${MATCH_COLUMNS} FROM matches WHERE kickoff >= $1 AND kickoff < $2 ORDER BY kickoff`,
      [start, end],
    );
    return r.rows.map(toStored);
  }

  async listUnfinalized(from: Date, to: Date) {
    const r = await this.pool.query<MatchRow>(
      `SELECT ${MATCH_COLUMNS} FROM matches WHERE finalized_at IS NULL AND kickoff >= $1 AND kickoff <= $2`,
      [from, to],
    );
    return r.rows.map(toStored);
  }

  async commit(updates: readonly MatchUpdate[], changes: readonly MatchChange[]) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const u of updates) {
        const m = u.match;
        if (u.detail) {
          await client.query(
            `INSERT INTO matches (id, competition_id, kickoff, status, source, data, events, statistics, lineups, last_synced_at, detail_synced_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,now())
             ON CONFLICT (id) DO UPDATE SET competition_id = EXCLUDED.competition_id, kickoff = EXCLUDED.kickoff,
               status = EXCLUDED.status, source = EXCLUDED.source, data = EXCLUDED.data, events = EXCLUDED.events,
               statistics = EXCLUDED.statistics, lineups = EXCLUDED.lineups, last_synced_at = EXCLUDED.last_synced_at,
               detail_synced_at = EXCLUDED.detail_synced_at, updated_at = now()`,
            [
              m.id,
              m.competition.id,
              m.kickoff,
              m.status,
              m.provenance.source,
              JSON.stringify(m),
              JSON.stringify(u.detail.events),
              JSON.stringify(u.detail.statistics),
              JSON.stringify(u.detail.lineups),
              u.syncedAt,
            ],
          );
        } else {
          await client.query(
            `INSERT INTO matches (id, competition_id, kickoff, status, source, data, last_synced_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,now())
             ON CONFLICT (id) DO UPDATE SET competition_id = EXCLUDED.competition_id, kickoff = EXCLUDED.kickoff,
               status = EXCLUDED.status, source = EXCLUDED.source, data = EXCLUDED.data,
               last_synced_at = EXCLUDED.last_synced_at, updated_at = now()`,
            [
              m.id,
              m.competition.id,
              m.kickoff,
              m.status,
              m.provenance.source,
              JSON.stringify(m),
              u.syncedAt,
            ],
          );
        }
      }
      const fresh: MatchChange[] = [];
      for (const c of changes) {
        const r = await client.query(
          `INSERT INTO match_changes (dedupe_key, match_id, kind, payload) VALUES ($1,$2,$3,$4)
           ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
          [c.dedupeKey, c.matchId, c.kind, JSON.stringify(c)],
        );
        if (r.rowCount) fresh.push(c);
      }
      await client.query('COMMIT');
      return fresh;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async markFinalized(ids: readonly string[], at: string) {
    if (!ids.length) return;
    await this.pool.query('UPDATE matches SET finalized_at = $2 WHERE id = ANY($1::text[])', [
      ids,
      at,
    ]);
  }

  async claimPendingChanges(limit: number) {
    // SKIP LOCKED : plusieurs dispatchers peuvent tourner sans jamais traiter deux fois la même ligne.
    const r = await this.pool.query<{ payload: MatchChange }>(
      `UPDATE match_changes SET claimed_at = now()
       WHERE id IN (SELECT id FROM match_changes WHERE claimed_at IS NULL ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED)
       RETURNING payload`,
      [limit],
    );
    return r.rows.map((x) => x.payload);
  }

  async upsertCompetitions(list: Parameters<MatchRepository['upsertCompetitions']>[0]) {
    for (const c of list) {
      await this.pool.query(
        `INSERT INTO competitions (id, data, coverage, updated_at) VALUES ($1,$2,$3,now())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, coverage = EXCLUDED.coverage, updated_at = now()`,
        [c.competition.id, JSON.stringify(c.competition), JSON.stringify(c.coverage)],
      );
    }
  }

  async listCompetitions() {
    const r = await this.pool.query('SELECT data, coverage FROM competitions');
    return r.rows.map((x) => ({ competition: x.data, coverage: x.coverage }));
  }

  async getCompetition(id: string) {
    const r = await this.pool.query('SELECT data, coverage FROM competitions WHERE id = $1', [id]);
    return r.rows[0] ? { competition: r.rows[0].data, coverage: r.rows[0].coverage } : null;
  }
}

interface InstallationRow {
  id: string;
  secret_hash: string;
  platform: Installation['platform'];
  locale: string;
  time_zone: string;
  push_token: string | null;
  categories: NotificationCategory[];
  quiet_start: string | null;
  quiet_end: string | null;
  created_at: Date;
  last_seen_at: Date;
}

export class PgInstallationRepository implements InstallationRepository {
  constructor(private readonly pool: pg.Pool) {}

  private async load(row: InstallationRow): Promise<Installation> {
    const follows = await this.pool.query<{ kind: FollowTarget['kind']; target_id: string }>(
      'SELECT kind, target_id FROM follows WHERE installation_id = $1 ORDER BY kind, target_id',
      [row.id],
    );
    return {
      id: row.id,
      secretHash: row.secret_hash,
      platform: row.platform,
      locale: row.locale,
      timeZone: row.time_zone,
      pushToken: row.push_token,
      createdAt: row.created_at.toISOString(),
      lastSeenAt: row.last_seen_at.toISOString(),
      preferences: {
        follows: follows.rows.map((f) => ({ kind: f.kind, id: f.target_id })),
        categories: row.categories,
        quietHours:
          row.quiet_start && row.quiet_end ? { start: row.quiet_start, end: row.quiet_end } : null,
      },
    };
  }

  async create(input: Omit<Installation, 'createdAt' | 'lastSeenAt' | 'preferences'>) {
    const r = await this.pool.query<InstallationRow>(
      `INSERT INTO installations (id, secret_hash, platform, locale, time_zone, push_token) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [input.id, input.secretHash, input.platform, input.locale, input.timeZone, input.pushToken],
    );
    const row = r.rows[0];
    if (!row) throw new Error('Insertion d’installation sans retour');
    return this.load(row);
  }

  async get(id: string) {
    const r = await this.pool.query<InstallationRow>('SELECT * FROM installations WHERE id = $1', [
      id,
    ]);
    return r.rows[0] ? this.load(r.rows[0]) : null;
  }

  async touch(id: string, patch: Partial<Pick<Installation, 'locale' | 'timeZone' | 'pushToken'>>) {
    await this.pool.query(
      `UPDATE installations SET locale = COALESCE($2, locale), time_zone = COALESCE($3, time_zone),
         push_token = CASE WHEN $5::boolean THEN $4 ELSE push_token END, last_seen_at = now() WHERE id = $1`,
      [
        id,
        patch.locale ?? null,
        patch.timeZone ?? null,
        patch.pushToken ?? null,
        'pushToken' in patch,
      ],
    );
  }

  async setPreferences(id: string, prefs: SubscriptionPreferences) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE installations SET categories = $2, quiet_start = $3, quiet_end = $4 WHERE id = $1',
        [id, prefs.categories, prefs.quietHours?.start ?? null, prefs.quietHours?.end ?? null],
      );
      await client.query('DELETE FROM follows WHERE installation_id = $1', [id]);
      if (prefs.follows.length) {
        await client.query(
          `INSERT INTO follows (installation_id, kind, target_id)
           SELECT $1, k, t FROM unnest($2::text[], $3::text[]) AS x(k, t) ON CONFLICT DO NOTHING`,
          [id, prefs.follows.map((f) => f.kind), prefs.follows.map((f) => f.id)],
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(id: string) {
    // ON DELETE CASCADE supprime abonnements et historique d'envoi.
    const r = await this.pool.query('DELETE FROM installations WHERE id = $1', [id]);
    return (r.rowCount ?? 0) > 0;
  }

  async listDigestSubscribers(afterId: string | null, limit: number) {
    const r = await this.pool.query<InstallationRow>(
      `SELECT * FROM installations
       WHERE push_token IS NOT NULL AND 'daily_digest' = ANY(categories) AND ($1::uuid IS NULL OR id > $1::uuid)
       ORDER BY id LIMIT $2`,
      [afterId, limit],
    );
    return Promise.all(r.rows.map((row) => this.load(row)));
  }

  async findRecipients(targets: readonly FollowTarget[], category: NotificationCategory) {
    if (!targets.length) return [];
    const r = await this.pool.query<InstallationRow>(
      `SELECT DISTINCT i.* FROM installations i
       JOIN follows f ON f.installation_id = i.id
       JOIN unnest($1::text[], $2::text[]) AS t(k, id) ON f.kind = t.k AND f.target_id = t.id
       WHERE i.push_token IS NOT NULL AND $3 = ANY(i.categories)`,
      [targets.map((t) => t.kind), targets.map((t) => t.id), category],
    );
    return r.rows.flatMap((row): Recipient[] =>
      row.push_token === null
        ? []
        : [
            {
              installationId: row.id,
              pushToken: row.push_token,
              locale: row.locale,
              timeZone: row.time_zone,
              quietHours:
                row.quiet_start && row.quiet_end
                  ? { start: row.quiet_start, end: row.quiet_end }
                  : null,
            },
          ],
    );
  }

  async reserveDelivery(installationId: string, dedupeKey: string) {
    const r = await this.pool.query(
      `INSERT INTO notification_deliveries (installation_id, dedupe_key, status) VALUES ($1,$2,'pending') ON CONFLICT DO NOTHING`,
      [installationId, dedupeKey],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async updateDelivery(
    installationId: string,
    dedupeKey: string,
    status: DeliveryStatus,
    detail: { ticketId?: string; error?: string } = {},
  ) {
    await this.pool.query(
      `UPDATE notification_deliveries SET status = $3, ticket_id = COALESCE($4, ticket_id), error = $5, updated_at = now()
       WHERE installation_id = $1 AND dedupe_key = $2`,
      [installationId, dedupeKey, status, detail.ticketId ?? null, detail.error ?? null],
    );
  }

  async invalidatePushToken(token: string) {
    await this.pool.query('UPDATE installations SET push_token = NULL WHERE push_token = $1', [
      token,
    ]);
  }

  async purgeInactive(before: Date) {
    const r = await this.pool.query('DELETE FROM installations WHERE last_seen_at < $1', [before]);
    return r.rowCount ?? 0;
  }
}
