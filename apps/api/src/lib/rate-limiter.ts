/**
 * Limiteur de débit sortant vers un fournisseur : seau à jetons (requêtes/minute) +
 * budget journalier. Le budget restant est aussi recalé sur les en-têtes de quota renvoyés
 * par le fournisseur quand ils existent (source de vérité contractuelle).
 */
export interface QuotaSnapshot {
  perMinute: number;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  /** Ratio de budget restant rapporté au temps restant dans la journée (≥1 : confortable). */
  budgetHealth: number;
}

export class ProviderRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private usedToday = 0;
  private remainingFromProvider: number | null = null;
  private dayKey: string;

  constructor(
    private readonly perMinute: number,
    private readonly dailyLimit: number,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = perMinute;
    this.lastRefill = now();
    this.dayKey = this.currentDayKey();
  }

  private currentDayKey(): string {
    return new Date(this.now()).toISOString().slice(0, 10);
  }

  private refill(): void {
    const t = this.now();
    const day = this.currentDayKey();
    if (day !== this.dayKey) {
      this.dayKey = day;
      this.usedToday = 0;
      this.remainingFromProvider = null;
    }
    const elapsed = t - this.lastRefill;
    this.tokens = Math.min(this.perMinute, this.tokens + (elapsed / 60_000) * this.perMinute);
    this.lastRefill = t;
  }

  get remainingToday(): number {
    const local = this.dailyLimit - this.usedToday;
    return this.remainingFromProvider === null
      ? local
      : Math.min(local, this.remainingFromProvider);
  }

  /** Tente de consommer un jeton. Retourne le délai d'attente (ms) si impossible, 0 sinon. */
  tryAcquire(): number {
    this.refill();
    if (this.remainingToday <= 0) return Number.POSITIVE_INFINITY;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      this.usedToday += 1;
      return 0;
    }
    return Math.ceil(((1 - this.tokens) / this.perMinute) * 60_000);
  }

  /** Recalage sur les en-têtes du fournisseur (ex. x-ratelimit-requests-remaining). */
  observeProviderRemaining(remaining: number | null): void {
    if (remaining !== null && Number.isFinite(remaining)) this.remainingFromProvider = remaining;
  }

  snapshot(): QuotaSnapshot {
    this.refill();
    const msLeftInDay = 86_400_000 - (this.now() % 86_400_000);
    const fractionLeft = Math.max(msLeftInDay / 86_400_000, 1 / 1440);
    const remaining = this.remainingToday;
    return {
      perMinute: this.perMinute,
      dailyLimit: this.dailyLimit,
      usedToday: this.usedToday,
      remainingToday: remaining,
      budgetHealth: remaining / (this.dailyLimit * fractionLeft),
    };
  }
}
