/**
 * Implémentation mémoire des dépôts (développement et tests uniquement).
 * Les écritures stockent des copies ; les lectures de matchs renvoient les objets stockés SANS
 * copie (ils ne sont jamais modifiés en place : chaque écriture remplace l'objet). Les appelants
 * ne doivent pas muter les résultats.
 */
import { randomUUID } from 'node:crypto';
import type {
  FollowTarget,
  MatchChange,
  NotificationCategory,
  SubscriptionPreferences,
} from '@pf/domain';
import type {
  DeliveryStatus,
  Installation,
  InstallationRepository,
  MatchRepository,
  MatchUpdate,
  Recipient,
  StoredMatch,
} from './types';

const clone = <T>(v: T): T => structuredClone(v);

export class MemoryMatchRepository implements MatchRepository {
  private readonly matches = new Map<string, StoredMatch>();
  private readonly changeKeys = new Set<string>();
  private readonly pending: MatchChange[] = [];
  private readonly competitions = new Map<
    string,
    Awaited<ReturnType<MatchRepository['listCompetitions']>>[number]
  >();

  async getMatch(id: string) {
    return this.matches.get(id) ?? null;
  }

  async getMatches(ids: readonly string[]) {
    return ids.flatMap((id) => {
      const m = this.matches.get(id);
      return m ? [m] : [];
    });
  }

  async listByKickoffRange(start: Date, end: Date) {
    const a = start.toISOString();
    const b = end.toISOString();
    return [...this.matches.values()].filter((m) => m.match.kickoff >= a && m.match.kickoff < b);
  }

  async listUnfinalized(from: Date, to: Date) {
    const a = from.toISOString();
    const b = to.toISOString();
    return [...this.matches.values()].filter(
      (m) => m.finalizedAt === null && m.match.kickoff >= a && m.match.kickoff <= b,
    );
  }

  async commit(updates: readonly MatchUpdate[], changes: readonly MatchChange[]) {
    for (const u of updates) {
      const prev = this.matches.get(u.match.id);
      this.matches.set(u.match.id, {
        match: clone(u.match),
        events: u.detail ? clone(u.detail.events) : (prev?.events ?? []),
        statistics: u.detail ? clone(u.detail.statistics) : (prev?.statistics ?? null),
        lineups: u.detail ? clone(u.detail.lineups) : (prev?.lineups ?? null),
        lastSyncedAt: u.syncedAt,
        detailSyncedAt: u.detail ? u.syncedAt : (prev?.detailSyncedAt ?? null),
        finalizedAt: prev?.finalizedAt ?? null,
      });
    }
    const fresh: MatchChange[] = [];
    for (const c of changes) {
      if (this.changeKeys.has(c.dedupeKey)) continue;
      this.changeKeys.add(c.dedupeKey);
      this.pending.push(clone(c));
      fresh.push(c);
    }
    return fresh;
  }

  async markFinalized(ids: readonly string[], at: string) {
    for (const id of ids) {
      const m = this.matches.get(id);
      if (m) this.matches.set(id, { ...m, finalizedAt: at });
    }
  }

  async claimPendingChanges(limit: number) {
    return this.pending.splice(0, limit);
  }

  async upsertCompetitions(list: Parameters<MatchRepository['upsertCompetitions']>[0]) {
    for (const c of list) this.competitions.set(c.competition.id, clone(c));
  }

  async listCompetitions() {
    return [...this.competitions.values()].map(clone);
  }

  async getCompetition(id: string) {
    const c = this.competitions.get(id);
    return c ? clone(c) : null;
  }
}

const DEFAULT_PREFS: SubscriptionPreferences = {
  follows: [],
  categories: ['kickoff', 'goal', 'goal_cancelled', 'red_card', 'full_time', 'lineups'],
  quietHours: null,
};

export class MemoryInstallationRepository implements InstallationRepository {
  private readonly installations = new Map<string, Installation>();
  private readonly deliveries = new Map<
    string,
    { status: DeliveryStatus; ticketId?: string; error?: string }
  >();

  async create(input: Omit<Installation, 'createdAt' | 'lastSeenAt' | 'preferences'>) {
    const now = new Date().toISOString();
    const inst: Installation = {
      ...input,
      id: input.id || randomUUID(),
      createdAt: now,
      lastSeenAt: now,
      preferences: clone(DEFAULT_PREFS),
    };
    this.installations.set(inst.id, inst);
    return clone(inst);
  }

  async get(id: string) {
    const i = this.installations.get(id);
    return i ? clone(i) : null;
  }

  async touch(id: string, patch: Partial<Pick<Installation, 'locale' | 'timeZone' | 'pushToken'>>) {
    const i = this.installations.get(id);
    if (i) Object.assign(i, patch, { lastSeenAt: new Date().toISOString() });
  }

  async setPreferences(id: string, prefs: SubscriptionPreferences) {
    const i = this.installations.get(id);
    if (i) i.preferences = clone(prefs);
  }

  async delete(id: string) {
    for (const k of [...this.deliveries.keys()])
      if (k.startsWith(`${id}|`)) this.deliveries.delete(k);
    return this.installations.delete(id);
  }

  async listDigestSubscribers(afterId: string | null, limit: number) {
    return [...this.installations.values()]
      .filter(
        (i) =>
          i.pushToken &&
          i.preferences.categories.includes('daily_digest') &&
          (afterId === null || i.id > afterId),
      )
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, limit)
      .map(clone);
  }

  async findRecipients(targets: readonly FollowTarget[], category: NotificationCategory) {
    const keys = new Set(targets.map((t) => `${t.kind}:${t.id}`));
    const out: Recipient[] = [];
    for (const i of this.installations.values()) {
      if (!i.pushToken || !i.preferences.categories.includes(category)) continue;
      if (!i.preferences.follows.some((f) => keys.has(`${f.kind}:${f.id}`))) continue;
      out.push({
        installationId: i.id,
        pushToken: i.pushToken,
        locale: i.locale,
        timeZone: i.timeZone,
        quietHours: i.preferences.quietHours,
      });
    }
    return out;
  }

  async reserveDelivery(installationId: string, dedupeKey: string) {
    const k = `${installationId}|${dedupeKey}`;
    if (this.deliveries.has(k)) return false;
    this.deliveries.set(k, { status: 'pending' });
    return true;
  }

  async updateDelivery(
    installationId: string,
    dedupeKey: string,
    status: DeliveryStatus,
    detail: { ticketId?: string; error?: string } = {},
  ) {
    this.deliveries.set(`${installationId}|${dedupeKey}`, { status, ...detail });
  }

  async invalidatePushToken(token: string) {
    for (const i of this.installations.values()) if (i.pushToken === token) i.pushToken = null;
  }

  async purgeInactive(before: Date) {
    let n = 0;
    for (const i of [...this.installations.values()]) {
      if (i.lastSeenAt < before.toISOString()) {
        await this.delete(i.id);
        n++;
      }
    }
    return n;
  }

  /** Inspection pour les tests. */
  deliveryStatus(installationId: string, dedupeKey: string) {
    return this.deliveries.get(`${installationId}|${dedupeKey}`);
  }
}
