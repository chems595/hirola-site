import { describe, expect, it } from 'vitest';
import { DigestJob } from '../../src/notifications/digest';
import { LogTransport } from '../../src/notifications/transport';
import { MemoryInstallationRepository, MemoryMatchRepository } from '../../src/store/memory';
import { baseMatch, silentLog } from '../helpers';

async function setup() {
  const matches = new MemoryMatchRepository();
  const inst = new MemoryInstallationRepository();
  const transport = new LogTransport();
  const job = new DigestJob(matches, inst, transport, silentLog);
  await matches.commit(
    [
      {
        match: baseMatch({ kickoff: '2026-12-05T20:00:00.000Z' }),
        syncedAt: '2026-12-05T06:00:00Z',
      },
    ],
    [],
  );
  const a = await inst.create({
    id: 'a',
    secretHash: 'x',
    platform: 'ios',
    locale: 'fr-FR',
    timeZone: 'Europe/Paris',
    pushToken: 'ExponentPushToken[a]',
  });
  await inst.setPreferences(a.id, {
    follows: [{ kind: 'team', id: 't_af_10' }],
    categories: ['daily_digest'],
    quietHours: null,
  });
  return { job, transport, inst };
}

describe('résumé du matin', () => {
  it('pas avant 9 h locales ; une seule fois par jour ; heure locale dans le texte', async () => {
    const s = await setup();
    expect((await s.job.run(new Date('2026-12-05T07:30:00Z'))).sent).toBe(0); // 08:30 à Paris
    expect((await s.job.run(new Date('2026-12-05T08:05:00Z'))).sent).toBe(1); // 09:05
    expect(s.transport.sent[0]!.message.title).toBe("Aujourd'hui : 1 match de vos équipes");
    expect(s.transport.sent[0]!.message.body).toContain('21:00 Alpha – Beta');
    expect((await s.job.run(new Date('2026-12-05T10:00:00Z'))).sent).toBe(0);
  });
  it('rien sans match ni sans abonnement, heures calmes respectées', async () => {
    const s = await setup();
    await s.inst.setPreferences('a', {
      follows: [{ kind: 'team', id: 'autre' }],
      categories: ['daily_digest'],
      quietHours: null,
    });
    expect((await s.job.run(new Date('2026-12-05T08:05:00Z'))).sent).toBe(0);
    await s.inst.setPreferences('a', {
      follows: [{ kind: 'team', id: 't_af_10' }],
      categories: ['goal'],
      quietHours: null,
    });
    expect((await s.job.run(new Date('2026-12-05T08:05:00Z'))).sent).toBe(0);
    await s.inst.setPreferences('a', {
      follows: [{ kind: 'team', id: 't_af_10' }],
      categories: ['daily_digest'],
      quietHours: { start: '08:00', end: '10:00' },
    });
    expect((await s.job.run(new Date('2026-12-05T08:05:00Z'))).sent).toBe(0);
  });
});
