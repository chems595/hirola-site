import { describe, expect, it } from 'vitest';
import { ApiFootballProvider } from '../../src/providers/api-football/provider';
import { ProviderError } from '../../src/lib/retry';
import { afFixture } from '../fixtures/api-football';

function provider(
  responses: (() => Response)[],
  extra: Partial<ConstructorParameters<typeof ApiFootballProvider>[0]> = {},
) {
  const calls: URL[] = [];
  let i = 0;
  const fetchImpl = (async (url: URL, init?: RequestInit) => {
    calls.push(url);
    expect((init?.headers as Record<string, string>)['x-apisports-key']).toBe('test-key');
    const r = responses[Math.min(i++, responses.length - 1)]!;
    return r();
  }) as unknown as typeof fetch;
  const p = new ApiFootballProvider({
    apiKey: 'test-key',
    baseUrl: 'https://example.invalid',
    dailyQuota: 100,
    perMinute: 100,
    leagues: [],
    fetchImpl,
    sleep: async () => {},
    ...extra,
  });
  return { p, calls };
}

const ok =
  (response: unknown[], headers: Record<string, string> = {}) =>
  () =>
    new Response(
      JSON.stringify({
        get: 'fixtures',
        parameters: {},
        errors: [],
        results: response.length,
        response,
      }),
      { status: 200, headers: { 'content-type': 'application/json', ...headers } },
    );

describe('ApiFootballProvider transport', () => {
  it('appelle /fixtures?live=all et normalise', async () => {
    const { p, calls } = provider([ok([afFixture()], { 'x-ratelimit-requests-remaining': '42' })]);
    const live = await p.getLiveMatches();
    expect(live[0]!.id).toBe('m_af_1001');
    expect(calls[0]!.pathname).toBe('/fixtures');
    expect(calls[0]!.searchParams.get('live')).toBe('all');
    expect(p.health().quotaRemainingToday).toBe(42);
  });

  it('regroupe les détails par lots de 20 (fixtures?ids=)', async () => {
    const { p, calls } = provider([ok([afFixture()])]);
    await p.getMatchDetails(Array.from({ length: 45 }, (_, i) => `m_af_${i + 1}`));
    expect(calls).toHaveLength(3);
    expect(calls[0]!.searchParams.get('ids')!.split('-')).toHaveLength(20);
    expect(calls[2]!.searchParams.get('ids')!.split('-')).toHaveLength(5);
  });

  it('erreur fournisseur dans un HTTP 200 (clé invalide) ⇒ ProviderError auth, sans retry', async () => {
    const { p, calls } = provider([
      () =>
        new Response(
          JSON.stringify({ errors: { token: 'Error/Missing application key' }, response: [] }),
          { status: 200 },
        ),
    ]);
    await expect(p.getLiveMatches()).rejects.toMatchObject({ kind: 'auth' });
    expect(calls).toHaveLength(1);
  });

  it('5xx ⇒ retry avec backoff puis succès', async () => {
    const { p, calls } = provider([() => new Response('boom', { status: 502 }), ok([afFixture()])]);
    expect(await p.getLiveMatches()).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it('quota journalier épuisé ⇒ plus aucun appel', async () => {
    const { p, calls } = provider([ok([])], { dailyQuota: 1 });
    await p.getLiveMatches();
    await expect(p.getLiveMatches()).rejects.toBeInstanceOf(ProviderError);
    expect(calls).toHaveLength(1);
  });

  it('pannes répétées ⇒ disjoncteur ouvert, fournisseur signalé indisponible', async () => {
    const { p } = provider([() => new Response('down', { status: 503 })]);
    for (let i = 0; i < 5; i++) await p.getLiveMatches().catch(() => undefined);
    expect(p.health().healthy).toBe(false);
  });

  it('refus de l’offre gratuite ⇒ erreur « plan », sans retry, et le service n’est PAS coupé', async () => {
    const planRefusal = () =>
      new Response(
        JSON.stringify({
          errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' },
          response: [],
        }),
        { status: 200 },
      );
    const responses = Array.from({ length: 8 }, () => planRefusal);
    const { p, calls } = provider([...responses, ok([afFixture()])]);
    for (let i = 0; i < 8; i++)
      await expect(p.getLiveMatches()).rejects.toMatchObject({ kind: 'plan' });
    expect(calls).toHaveLength(8); // aucun nouvel essai inutile
    expect(p.health().healthy).toBe(true); // le disjoncteur reste fermé
    expect(await p.getLiveMatches()).toHaveLength(1); // les demandes autorisées passent toujours
  });

  it('offre gratuite : dates hors fenêtre refusées sans requête, fenêtre apprise du message', async () => {
    const now = () => new Date('2026-11-30T12:00:00Z');
    const { p, calls } = provider(
      [
        ok([afFixture()]),
        () =>
          new Response(
            JSON.stringify({
              errors: {
                plan: 'Free plans do not have access to this date, try from 2026-11-30 to 2026-11-30.',
              },
              response: [],
            }),
            { status: 200 },
          ),
        ok([afFixture()]),
      ],
      { freePlan: true, now },
    );
    expect(await p.getMatchesByUtcDate('2026-11-30')).toHaveLength(1);
    await expect(p.getMatchesByUtcDate('2026-12-03')).rejects.toMatchObject({ kind: 'plan' });
    expect(calls).toHaveLength(1); // aucune requête gaspillée
    // Le fournisseur annonce une fenêtre plus étroite : elle est retenue.
    await expect(p.getMatchesByUtcDate('2026-12-01')).rejects.toMatchObject({ kind: 'plan' });
    expect(calls).toHaveLength(2);
    await expect(p.getMatchesByUtcDate('2026-12-01')).rejects.toMatchObject({ kind: 'plan' });
    expect(calls).toHaveLength(2);
    expect(await p.getMatchesByUtcDate('2026-11-30')).toHaveLength(1);
  });

  it('refuse un identifiant d’un autre fournisseur', async () => {
    const { p } = provider([ok([])]);
    await expect(p.getMatchDetails(['m_demo_x'])).rejects.toBeInstanceOf(ProviderError);
  });
});

describe('réserve de quota (offre gratuite)', () => {
  it('les fiches à la demande cèdent la priorité au suivi des matchs', async () => {
    const { p, calls } = provider([ok([afFixture()], { 'x-ratelimit-requests-remaining': '10' })], {
      coldReserve: 15,
    });
    await p.getLiveMatches(); // synchro : autorisée
    await expect(p.getTeam('t_af_10')).rejects.toMatchObject({ kind: 'quota' });
    expect(calls).toHaveLength(1);
  });
});
