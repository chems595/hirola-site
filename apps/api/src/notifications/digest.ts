/**
 * Résumé du matin : à partir de 9 h (heure locale de l'utilisateur), UNE notification par jour
 * listant les matchs du jour de ses équipes et compétitions suivies. Jamais deux fois le même jour
 * (réservation unique), rien si aucun match. Respecte les heures calmes.
 */
import { dayRangeUtc, localDateKey, localTime, type Match } from '@pf/domain';
import type { Logger } from '../sync/engine';
import type { InstallationRepository, MatchRepository } from '../store/types';
import { inQuietHours, langOf, type Lang } from './messages';
import type { PushTransport } from './transport';

const TITLE: Record<Lang, (n: number) => string> = {
  fr: (n) => `Aujourd'hui : ${n} match${n > 1 ? 's' : ''} de vos équipes`,
  en: (n) => `Today: ${n} match${n > 1 ? 'es' : ''} for your teams`,
  es: (n) => `Hoy: ${n} partido${n > 1 ? 's' : ''} de tus equipos`,
  de: (n) => `Heute: ${n} Spiel${n > 1 ? 'e' : ''} deiner Teams`,
  it: (n) => `Oggi: ${n} partit${n > 1 ? 'e' : 'a'} delle tue squadre`,
  pt: (n) => `Hoje: ${n} jogo${n > 1 ? 's' : ''} das suas equipas`,
  ar: (n) => `اليوم: ${n} مباراة لفرقك`,
};

export const DIGEST_HOUR = '09:00';

export class DigestJob {
  constructor(
    private readonly matches: MatchRepository,
    private readonly installations: InstallationRepository,
    private readonly transport: PushTransport,
    private readonly log: Logger,
  ) {}

  async run(now: Date = new Date()): Promise<{ sent: number; skipped: number }> {
    let after: string | null = null;
    let sent = 0;
    let skipped = 0;
    for (;;) {
      const page = await this.installations.listDigestSubscribers(after, 200);
      const last = page.at(-1);
      if (!last) break;
      after = last.id;
      for (const inst of page) {
        let localNow: string;
        let day: string;
        try {
          localNow = localTime(now, inst.timeZone);
          day = localDateKey(now, inst.timeZone);
        } catch {
          continue;
        }
        if (localNow < DIGEST_HOUR || !inst.pushToken) continue;
        if (inQuietHours(inst.preferences.quietHours, inst.timeZone, now)) continue;
        const follows = inst.preferences.follows;
        const teamIds = new Set(follows.filter((f) => f.kind === 'team').map((f) => f.id));
        const compIds = new Set(follows.filter((f) => f.kind === 'competition').map((f) => f.id));
        if (!teamIds.size && !compIds.size) continue;
        const range = dayRangeUtc(day, inst.timeZone);
        const todays = (await this.matches.listByKickoffRange(range.start, range.end))
          .map((s) => s.match)
          .filter(
            (m) =>
              teamIds.has(m.home.id) || teamIds.has(m.away.id) || compIds.has(m.competition.id),
          )
          .filter((m) => m.status === 'scheduled' || m.status === 'time_tbd')
          .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
        const key = `digest:${day}`;
        const first = todays[0];
        if (!first) continue;
        if (!(await this.installations.reserveDelivery(inst.id, key))) {
          skipped++;
          continue;
        }
        const lang = langOf(inst.locale);
        const line = (m: Match) =>
          `${localTime(m.kickoff, inst.timeZone)} ${m.home.shortName} – ${m.away.shortName}`;
        const demo = todays.some((m) => m.provenance.source === 'demo');
        const [ticket] = await this.transport.send([
          {
            token: inst.pushToken,
            message: {
              title: `${demo ? '[DEMO] ' : ''}${TITLE[lang](todays.length)}`,
              body: todays.slice(0, 4).map(line).join('\n') + (todays.length > 4 ? '\n…' : ''),
              threadId: 'daily-digest',
              data: {
                matchId: first.id,
                kind: 'kickoff',
                url: `projetfootball://match/${first.id}`,
              },
            },
          },
        ]);
        await this.installations.updateDelivery(
          inst.id,
          key,
          ticket?.ok ? 'sent' : 'failed',
          ticket?.ok ? {} : { error: ticket?.error ?? 'unknown' },
        );
        if (ticket?.ok) sent++;
      }
    }
    if (sent) this.log.info({ sent }, 'daily digest sent');
    return { sent, skipped };
  }
}
