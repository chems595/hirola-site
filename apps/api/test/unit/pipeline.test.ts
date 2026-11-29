import { makeProvenance, type GoalEvent } from '@pf/domain';
import { describe, expect, it } from 'vitest';
import { NotificationDispatcher } from '../../src/notifications/dispatcher';
import { buildMessage, inQuietHours } from '../../src/notifications/messages';
import { LogTransport } from '../../src/notifications/transport';
import { MemoryBus, type BusMessage } from '../../src/realtime/bus';
import { MemoryInstallationRepository, MemoryMatchRepository } from '../../src/store/memory';
import { SyncEngine } from '../../src/sync/engine';
import { MemoryStatusStore } from '../../src/sync/status';
import { baseMatch, ScriptedProvider, silentLog } from '../helpers';

const goal = (id: string, minute: number): GoalEvent => ({
  id,
  type: 'goal',
  kind: 'normal',
  minute,
  extraMinute: null,
  side: 'home',
  player: { id: 'p_af_9', name: 'A. Buteur', photoUrl: null },
  assist: null,
  scoreAfter: null,
  cancelled: false,
  provenance: makeProvenance('api-football', id, '2026-11-29T20:10:00Z'),
});

async function setup() {
  const provider = new ScriptedProvider();
  const repo = new MemoryMatchRepository();
  const inst = new MemoryInstallationRepository();
  const bus = new MemoryBus();
  const published: BusMessage[] = [];
  await bus.subscribe((m) => published.push(m));
  const status = new MemoryStatusStore();
  const engine = new SyncEngine(provider, repo, bus, status, silentLog);
  const transport = new LogTransport();
  const dispatcher = new NotificationDispatcher(repo, inst, transport, silentLog);
  return { provider, repo, inst, bus, published, status, engine, transport, dispatcher };
}

describe('pipeline synchro → diff → outbox → notifications', () => {
  it('scénario complet de match, sans doublon', async () => {
    const s = await setup();
    const a = await s.inst.create({
      id: 'i-a',
      secretHash: 'x',
      platform: 'ios',
      locale: 'fr-FR',
      timeZone: 'Europe/Paris',
      pushToken: 'ExponentPushToken[aaa]',
    });
    await s.inst.setPreferences(a.id, {
      follows: [{ kind: 'team', id: 't_af_10' }],
      categories: ['kickoff', 'goal', 'full_time', 'lineups'],
      quietHours: null,
    });
    const b = await s.inst.create({
      id: 'i-b',
      secretHash: 'x',
      platform: 'android',
      locale: 'en-GB',
      timeZone: 'UTC',
      pushToken: 'ExponentPushToken[bbb]',
    });
    await s.inst.setPreferences(b.id, {
      follows: [{ kind: 'match', id: 'm_af_1' }],
      categories: ['goal'],
      quietHours: { start: '00:00', end: '23:59' },
    });

    // T0 : programmé
    s.provider.set(baseMatch());
    await s.engine.tick(new Date('2026-11-29T19:00:00Z'));
    expect((await s.dispatcher.drain()).sent).toBe(0);

    // T1 : compositions publiées (dans l'heure)
    s.provider.set(baseMatch({ hasLineups: true }), [], true);
    await s.engine.tick(new Date('2026-11-29T19:10:00Z'));

    // T2 : coup d'envoi
    const live = baseMatch({
      status: 'first_half',
      hasLineups: true,
      clock: { elapsed: 1, extra: null, measuredAt: '2026-11-29T20:01:00Z' },
      score: {
        current: { home: 0, away: 0 },
        halftime: null,
        fulltime: null,
        extraTime: null,
        penalties: null,
      },
    });
    s.provider.set(live, [], true);
    await s.engine.tick(new Date('2026-11-29T20:01:00Z'));

    // T3 : but (score + événement)
    const scored = {
      ...live,
      clock: { elapsed: 23, extra: null, measuredAt: '2026-11-29T20:23:00Z' },
      score: { ...live.score, current: { home: 1, away: 0 } },
    };
    s.provider.set(scored, [goal('g1', 23)], true);
    const r3 = await s.engine.tick(new Date('2026-11-29T20:23:00Z'));
    expect(r3.changes.map((c) => c.kind)).toEqual(['goal']);
    expect(r3.changes[0]!.player?.name).toBe('A. Buteur');

    // T4 : même état rejoué ⇒ rien
    const r4 = await s.engine.tick(new Date('2026-11-29T20:23:20Z'));
    expect(r4.changes).toEqual([]);

    const rep = await s.dispatcher.drain(new Date('2026-11-29T20:23:30Z'));
    const titles = s.transport.sent.map((x) => `${x.token}:${x.message.title}`);
    expect(titles).toEqual([
      'ExponentPushToken[aaa]:Compositions officielles disponibles',
      "ExponentPushToken[aaa]:Coup d'envoi",
      'ExponentPushToken[aaa]:But pour Alpha',
    ]);
    expect(rep.skippedQuiet).toBe(1); // b est en heures calmes
    expect(s.transport.sent.find((x) => x.message.title.startsWith('But'))!.message.body).toContain(
      'A. Buteur',
    );

    // Rejouer l'outbox ne renvoie rien
    expect((await s.dispatcher.drain()).sent).toBe(0);

    // Diffusion temps réel émise
    expect(
      s.published.some((p) => p.message.type === 'change' && p.message.change.kind === 'goal'),
    ).toBe(true);
    expect(
      s.published.some((p) => p.topics.includes('match:m_af_1') && p.message.type === 'match'),
    ).toBe(true);
  });

  it('panne fournisseur : état exposé, données conservées, reprise', async () => {
    const s = await setup();
    s.provider.set(
      baseMatch({
        status: 'first_half',
        score: {
          current: { home: 0, away: 0 },
          halftime: null,
          fulltime: null,
          extraTime: null,
          penalties: null,
        },
      }),
    );
    await s.engine.tick(new Date('2026-11-29T20:05:00Z'));
    s.provider.failing = true;
    const r = await s.engine.tick(new Date('2026-11-29T20:10:00Z'));
    expect(r.errors.length).toBeGreaterThan(0);
    expect((await s.status.read())!.providerHealthy).toBe(false);
    expect(await s.repo.getMatch('m_af_1')).not.toBeNull();
    expect(
      s.published.some((p) => p.message.type === 'provider_status' && !p.message.healthy),
    ).toBe(true);
    s.provider.failing = false;
    await s.engine.tick(new Date('2026-11-29T20:40:00Z'));
    expect((await s.status.read())!.providerHealthy).toBe(true);
  });

  it('match terminé puis finalisé : plus aucun appel', async () => {
    const s = await setup();
    const fin = baseMatch({
      status: 'finished',
      kickoff: '2026-11-29T18:00:00.000Z',
      score: {
        current: { home: 1, away: 1 },
        halftime: null,
        fulltime: null,
        extraTime: null,
        penalties: null,
      },
    });
    s.provider.set(fin);
    await s.engine.tick(new Date('2026-11-29T20:00:00Z'));
    await s.engine.tick(new Date('2026-11-29T20:20:00Z'));
    await s.engine.tick(new Date('2026-11-29T22:00:00Z'));
    await s.engine.tick(new Date('2026-11-29T22:01:00Z'));
    expect((await s.repo.getMatch('m_af_1'))!.finalizedAt).not.toBeNull();
    s.provider.calls = [];
    await s.engine.tick(new Date('2026-11-29T22:02:00Z'));
    expect(s.provider.calls.some((c) => c.startsWith('details'))).toBe(false);
  });

  it('jeton invalide renvoyé par le transport ⇒ jeton supprimé', async () => {
    const s = await setup();
    const inst = await s.inst.create({
      id: 'i-c',
      secretHash: 'x',
      platform: 'ios',
      locale: 'fr',
      timeZone: 'UTC',
      pushToken: 'ExponentPushToken[dead]',
    });
    await s.inst.setPreferences(inst.id, {
      follows: [{ kind: 'match', id: 'm_af_1' }],
      categories: ['kickoff'],
      quietHours: null,
    });
    s.transport.send = async (batch) =>
      batch.map((x) => ({
        token: x.token,
        ok: false,
        error: 'DeviceNotRegistered',
        tokenInvalid: true,
      }));
    s.provider.set(baseMatch());
    await s.engine.tick(new Date('2026-11-29T19:55:00Z'));
    s.provider.set(
      baseMatch({
        status: 'first_half',
        score: {
          current: { home: 0, away: 0 },
          halftime: null,
          fulltime: null,
          extraTime: null,
          penalties: null,
        },
      }),
    );
    await s.engine.tick(new Date('2026-11-29T20:01:00Z'));
    const rep = await s.dispatcher.drain();
    expect(rep.failed).toBe(1);
    expect((await s.inst.get('i-c'))!.pushToken).toBeNull();
  });
});

describe('événements historiques', () => {
  it('le premier chargement des détails d’un match déjà connu ne produit aucune notification', async () => {
    const s = await setup();
    const inst = await s.inst.create({
      id: 'i-h',
      secretHash: 'x',
      platform: 'ios',
      locale: 'fr',
      timeZone: 'UTC',
      pushToken: 'ExponentPushToken[hist]',
    });
    await s.inst.setPreferences(inst.id, {
      follows: [{ kind: 'match', id: 'm_af_1' }],
      categories: ['red_card', 'lineups', 'goal'],
      quietHours: null,
    });
    const live1 = baseMatch({
      status: 'second_half',
      hasLineups: true,
      score: {
        current: { home: 1, away: 0 },
        halftime: null,
        fulltime: null,
        extraTime: null,
        penalties: null,
      },
    });
    // 1er tick : connu uniquement par le résumé (le fournisseur scripté renvoie aussi des détails :
    // on simule un résumé seul en retirant les événements du premier instantané).
    s.provider.set(live1);
    await s.engine.tick(new Date('2026-11-29T20:50:00Z'));
    await s.repo.commit(
      [{ match: (await s.repo.getMatch('m_af_1'))!.match, syncedAt: '2026-11-29T20:50:00Z' }],
      [],
    );
    const stored = await s.repo.getMatch('m_af_1');
    // Réinitialise l'état « détails jamais chargés » pour reproduire un match découvert via la liste du jour.
    (stored as { detailSyncedAt: string | null }).detailSyncedAt = null;
    s.provider.set(
      live1,
      [
        {
          id: 'red-old',
          type: 'card',
          kind: 'red',
          minute: 30,
          extraMinute: null,
          side: 'away',
          player: null,
          reason: null,
          provenance: live1.provenance,
        },
      ],
      true,
    );
    const r = await s.engine.tick(new Date('2026-11-29T20:51:00Z'));
    expect(r.changes.map((c) => c.kind)).toEqual([]);
    expect((await s.dispatcher.drain()).sent).toBe(0);
  });
});

describe('messages', () => {
  it('jamais de buteur inventé ; langue de repli anglaise ; démo étiquetée', () => {
    const m = baseMatch({ status: 'first_half' });
    const change = {
      kind: 'goal' as const,
      matchId: m.id,
      dedupeKey: 'k',
      occurredAt: '',
      side: 'away' as const,
      score: { home: 0, away: 1 },
      minute: 12,
      eventId: null,
      player: null,
    };
    const fr = buildMessage(change, m, 'fr-FR')!;
    expect(fr.title).toBe('But pour Beta');
    expect(fr.body).not.toContain('undefined');
    expect(buildMessage(change, m, 'xx')!.title).toBe('Goal for Beta');
    expect(buildMessage(change, m, 'ar')!.title).toContain('هدف');
    const demo = baseMatch({ provenance: makeProvenance('demo', '1', '2026-11-29T00:00:00Z') });
    expect(buildMessage(change, demo, 'fr')!.title.startsWith('[DEMO]')).toBe(true);
  });

  it('heures calmes traversant minuit dans le fuseau de l’utilisateur', () => {
    const q = { start: '23:00', end: '07:00' };
    expect(inQuietHours(q, 'Europe/Paris', new Date('2026-11-29T23:30:00Z'))).toBe(true); // 00:30 Paris
    expect(inQuietHours(q, 'Europe/Paris', new Date('2026-11-29T12:00:00Z'))).toBe(false);
    expect(inQuietHours(q, 'America/New_York', new Date('2026-11-29T05:00:00Z'))).toBe(true); // 00:00 NY
    expect(inQuietHours(null, 'UTC', new Date())).toBe(false);
  });
});
