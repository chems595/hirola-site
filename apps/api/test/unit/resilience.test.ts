import { describe, expect, it } from 'vitest';
import { TtlCache } from '../../src/lib/cache';
import { CircuitBreaker, CircuitOpenError } from '../../src/lib/circuit-breaker';
import { ProviderRateLimiter } from '../../src/lib/rate-limiter';
import { backoffDelay, isProviderOutage, ProviderError, withRetry } from '../../src/lib/retry';

describe('retry', () => {
  it('backoff exponentiel plafonné', () => {
    expect(backoffDelay(0, 100, 1000, () => 0.999)).toBe(99);
    expect(backoffDelay(10, 100, 1000, () => 0.999)).toBe(999);
  });
  it('ne réessaie pas les erreurs non transitoires', async () => {
    let n = 0;
    await expect(
      withRetry(
        async () => {
          n++;
          throw new ProviderError('x', 'auth');
        },
        {
          retries: 3,
          baseDelayMs: 1,
          maxDelayMs: 1,
          isRetryable: (e) => e instanceof ProviderError && e.retryable,
          sleep: async () => {},
        },
      ),
    ).rejects.toThrow();
    expect(n).toBe(1);
  });
  it('réessaie les erreurs réseau', async () => {
    let n = 0;
    const v = await withRetry(
      async () => {
        if (++n < 3) throw new ProviderError('x', 'network');
        return 'ok';
      },
      {
        retries: 3,
        baseDelayMs: 1,
        maxDelayMs: 1,
        isRetryable: (e) => e instanceof ProviderError && e.retryable,
        sleep: async () => {},
      },
    );
    expect(v).toBe('ok');
    expect(n).toBe(3);
  });
});

describe('CircuitBreaker', () => {
  it('ouvre après N échecs puis semi-ouvre après le délai', async () => {
    let t = 0;
    const cb = new CircuitBreaker(2, 1000, () => t);
    const fail = () =>
      cb.exec(async () => {
        throw new Error('x');
      });
    await expect(fail()).rejects.toThrow('x');
    await expect(fail()).rejects.toThrow('x');
    expect(cb.state).toBe('open');
    await expect(cb.exec(async () => 1)).rejects.toBeInstanceOf(CircuitOpenError);
    t = 1001;
    expect(cb.state).toBe('half_open');
    expect(await cb.exec(async () => 1)).toBe(1);
    expect(cb.state).toBe('closed');
  });

  it('les refus « métier » (offre, clé, paramètre) ne sont pas des pannes', async () => {
    let t = 0;
    const cb = new CircuitBreaker(2, 1000, () => t, isProviderOutage);
    const refuse = (kind: ProviderError['kind'], status: number | null = 200) =>
      cb.exec(async () => {
        throw new ProviderError('refus', kind, status);
      });
    for (let i = 0; i < 5; i++) await expect(refuse('plan')).rejects.toBeInstanceOf(ProviderError);
    await expect(refuse('auth', 403)).rejects.toBeInstanceOf(ProviderError);
    await expect(refuse('http', 400)).rejects.toBeInstanceOf(ProviderError);
    expect(cb.state).toBe('closed');
    // Une vraie panne ouvre toujours le disjoncteur…
    await expect(refuse('network', null)).rejects.toBeInstanceOf(ProviderError);
    await expect(refuse('http', 503)).rejects.toBeInstanceOf(ProviderError);
    expect(cb.state).toBe('open');
    // …et une réponse, même un refus, le referme dès la semi-ouverture.
    t = 1001;
    await expect(refuse('plan')).rejects.toBeInstanceOf(ProviderError);
    expect(cb.state).toBe('closed');
  });
});

describe('ProviderRateLimiter', () => {
  it('seau à jetons par minute et budget journalier', () => {
    let t = Date.UTC(2026, 10, 29, 12);
    const rl = new ProviderRateLimiter(2, 3, () => t);
    expect(rl.tryAcquire()).toBe(0);
    expect(rl.tryAcquire()).toBe(0);
    expect(rl.tryAcquire()).toBeGreaterThan(0);
    t += 30_000;
    expect(rl.tryAcquire()).toBe(0);
    t += 60_000;
    expect(rl.tryAcquire()).toBe(Number.POSITIVE_INFINITY);
    t += 86_400_000;
    expect(rl.tryAcquire()).toBe(0); // nouveau jour
  });
  it('recalage sur le quota annoncé par le fournisseur', () => {
    const rl = new ProviderRateLimiter(10, 1000, () => Date.UTC(2026, 10, 29, 12));
    rl.observeProviderRemaining(5);
    expect(rl.snapshot().remainingToday).toBe(5);
    expect(rl.snapshot().budgetHealth).toBeLessThan(0.1);
  });
});

describe('TtlCache', () => {
  it('single-flight : un seul chargement pour des appels concurrents', async () => {
    const c = new TtlCache<number>();
    let loads = 0;
    const load = async () => {
      loads++;
      await new Promise((r) => setTimeout(r, 10));
      return 42;
    };
    const r = await Promise.all(Array.from({ length: 50 }, () => c.getOrLoad('k', 1000, load)));
    expect(r.every((x) => x === 42)).toBe(true);
    expect(loads).toBe(1);
  });
  it('expiration et éviction LRU', () => {
    let t = 0;
    const c = new TtlCache<number>(2, () => t);
    c.set('a', 1, 100);
    c.set('b', 2, 100);
    c.get('a');
    c.set('c', 3, 100);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    t = 200;
    expect(c.get('a')).toBeUndefined();
  });
  it('un échec de chargement n’est pas mis en cache', async () => {
    const c = new TtlCache<number>();
    await expect(
      c.getOrLoad('k', 1000, async () => {
        throw new Error('x');
      }),
    ).rejects.toThrow();
    expect(await c.getOrLoad('k', 1000, async () => 1)).toBe(1);
  });
});
