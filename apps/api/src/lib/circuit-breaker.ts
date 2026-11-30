/**
 * Disjoncteur : après `failureThreshold` échecs consécutifs, on cesse d'appeler le fournisseur
 * pendant `cooldownMs` (état « ouvert »), puis on laisse passer un essai (« semi-ouvert »).
 * Protège les quotas et évite d'aggraver une panne fournisseur.
 */
export type CircuitState = 'closed' | 'open' | 'half_open';

export class CircuitOpenError extends Error {
  constructor(readonly until: number) {
    super('Circuit ouvert : fournisseur temporairement indisponible');
    this.name = 'CircuitOpenError';
  }
}

export class CircuitBreaker {
  private failures = 0;
  private openedAt: number | null = null;
  private halfOpenInFlight = false;

  constructor(
    private readonly failureThreshold = 5,
    private readonly cooldownMs = 30_000,
    private readonly now: () => number = Date.now,
    /** Seules ces erreurs comptent comme des pannes (par défaut : toutes). */
    private readonly isFailure: (err: unknown) => boolean = () => true,
  ) {}

  get state(): CircuitState {
    if (this.openedAt === null) return 'closed';
    return this.now() - this.openedAt >= this.cooldownMs ? 'half_open' : 'open';
  }

  get healthy(): boolean {
    return this.state === 'closed';
  }

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    const state = this.state;
    if (state === 'open' || (state === 'half_open' && this.halfOpenInFlight)) {
      throw new CircuitOpenError((this.openedAt ?? 0) + this.cooldownMs);
    }
    if (state === 'half_open') this.halfOpenInFlight = true;
    try {
      const result = await fn();
      this.failures = 0;
      this.openedAt = null;
      return result;
    } catch (err) {
      if (!this.isFailure(err)) {
        // Le fournisseur a répondu (refus métier) : il n'est pas en panne.
        this.failures = 0;
        this.openedAt = null;
        throw err;
      }
      this.failures++;
      if (state === 'half_open' || this.failures >= this.failureThreshold)
        this.openedAt = this.now();
      throw err;
    } finally {
      if (state === 'half_open') this.halfOpenInFlight = false;
    }
  }
}
