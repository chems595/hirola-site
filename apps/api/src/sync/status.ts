/** État de la synchronisation partagé entre le worker et les instances API. */
import type { Redis } from 'ioredis';

export interface SyncStatus {
  providerId: string;
  providerHealthy: boolean;
  lastTickAt: string | null;
  lastSuccessfulSyncAt: string | null;
  lastLiveSyncAt: string | null;
  lastError: { at: string; message: string; kind: string } | null;
  quotaRemainingToday: number | null;
  budgetHealth: number | null;
  slowdown: number;
  liveMatches: number;
}

export interface StatusStore {
  write(s: SyncStatus): Promise<void>;
  read(): Promise<SyncStatus | null>;
}

export class MemoryStatusStore implements StatusStore {
  private current: SyncStatus | null = null;
  async write(s: SyncStatus) {
    this.current = s;
  }
  async read() {
    return this.current;
  }
}

export class RedisStatusStore implements StatusStore {
  constructor(private readonly redis: Redis) {}
  async write(s: SyncStatus) {
    // Expire : si le worker meurt, l'API le voit (statut absent ⇒ « synchronisation arrêtée »).
    await this.redis.set('pf:sync:status', JSON.stringify(s), 'EX', 120);
  }
  async read() {
    const v = await this.redis.get('pf:sync:status');
    return v ? (JSON.parse(v) as SyncStatus) : null;
  }
}

/** Verrou de leader : un seul worker interroge le fournisseur à la fois. */
export interface LeaderLock {
  acquireOrRenew(): Promise<boolean>;
  release(): Promise<void>;
}

export class AlwaysLeader implements LeaderLock {
  async acquireOrRenew() {
    return true;
  }
  async release() {}
}

export class RedisLeaderLock implements LeaderLock {
  constructor(
    private readonly redis: Redis,
    private readonly ownerId: string,
    private readonly ttlMs = 30_000,
    private readonly key = 'pf:sync:leader',
  ) {}

  async acquireOrRenew() {
    const got = await this.redis.set(this.key, this.ownerId, 'PX', this.ttlMs, 'NX');
    if (got === 'OK') return true;
    // Renouvellement atomique si nous sommes déjà propriétaires.
    const renewed = await this.redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end",
      1,
      this.key,
      this.ownerId,
      String(this.ttlMs),
    );
    return renewed === 1;
  }

  async release() {
    await this.redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
      1,
      this.key,
      this.ownerId,
    );
  }
}
