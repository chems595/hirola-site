/** Retry avec backoff exponentiel et jitter (« full jitter »). */
export interface RetryOptions {
  retries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  /** Ne réessaie que si l'erreur est transitoire. */
  isRetryable?: (err: unknown) => boolean;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function backoffDelay(
  attempt: number,
  base: number,
  max: number,
  random = Math.random,
): number {
  const exp = Math.min(max, base * 2 ** attempt);
  return Math.floor(random() * exp);
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions,
): Promise<T> {
  const sleep = opts.sleep ?? defaultSleep;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= opts.retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      const retryable = opts.isRetryable ? opts.isRetryable(err) : true;
      if (!retryable || attempt === opts.retries) break;
      const hinted = err instanceof ProviderError && err.retryAfterMs ? err.retryAfterMs : 0;
      await sleep(
        Math.max(hinted, backoffDelay(attempt, opts.baseDelayMs, opts.maxDelayMs, opts.random)),
      );
    }
  }
  throw lastErr;
}

/** Erreur typée d'un fournisseur : permet de distinguer panne fournisseur / bug interne. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'timeout' | 'http' | 'quota' | 'auth' | 'plan' | 'invalid_payload',
    readonly status: number | null = null,
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'ProviderError';
  }

  get retryable(): boolean {
    return (
      this.kind === 'network' ||
      this.kind === 'timeout' ||
      (this.kind === 'http' && (this.status === null || this.status >= 500)) ||
      (this.kind === 'quota' && this.retryAfterMs !== null && this.retryAfterMs < 60_000)
    );
  }
}

/**
 * Panne réelle du fournisseur (réseau, délai, 5xx, réponse illisible). Les refus « métier »
 * (offre, clé, quota, paramètre) ne sont PAS des pannes : ils ne doivent pas couper tout le service.
 */
export const isProviderOutage = (err: unknown): boolean =>
  err instanceof ProviderError &&
  (err.kind === 'network' ||
    err.kind === 'timeout' ||
    err.kind === 'invalid_payload' ||
    (err.kind === 'http' && (err.status === null || err.status >= 500)));

export const isRetryableProviderError = (err: unknown): boolean =>
  err instanceof ProviderError && err.retryable;
