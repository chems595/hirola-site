/**
 * Distribution des notifications à partir de l'outbox des changements.
 * Garanties : jamais deux fois la même notification à la même installation (réservation unique
 * (installation, clé)), respect des préférences et des heures calmes, suivi de livraison.
 */
import { notificationCategoryOf, type FollowTarget, type MatchChange } from '@pf/domain';
import type { Logger } from '../sync/engine';
import type { InstallationRepository, MatchRepository } from '../store/types';
import { buildMessage, inQuietHours, type PushMessage } from './messages';
import type { PushTransport } from './transport';

export interface DispatchReport {
  changes: number;
  sent: number;
  skippedQuiet: number;
  duplicates: number;
  failed: number;
}

export class NotificationDispatcher {
  constructor(
    private readonly matches: MatchRepository,
    private readonly installations: InstallationRepository,
    private readonly transport: PushTransport,
    private readonly log: Logger,
  ) {}

  async drain(now: Date = new Date(), limit = 200): Promise<DispatchReport> {
    const report: DispatchReport = {
      changes: 0,
      sent: 0,
      skippedQuiet: 0,
      duplicates: 0,
      failed: 0,
    };
    const changes = await this.matches.claimPendingChanges(limit);
    report.changes = changes.length;
    for (const change of changes) await this.dispatchOne(change, now, report);
    return report;
  }

  private async dispatchOne(change: MatchChange, now: Date, report: DispatchReport): Promise<void> {
    const category = notificationCategoryOf(change.kind);
    if (!category) return;
    const stored = await this.matches.getMatch(change.matchId);
    if (!stored) return;
    const m = stored.match;
    const targets: FollowTarget[] = [
      { kind: 'match', id: m.id },
      { kind: 'team', id: m.home.id },
      { kind: 'team', id: m.away.id },
      { kind: 'competition', id: m.competition.id },
      ...(change.player ? [{ kind: 'player' as const, id: change.player.id }] : []),
    ];
    const recipients = await this.installations.findRecipients(targets, category);
    const batch: { token: string; message: PushMessage; installationId: string }[] = [];
    for (const r of recipients) {
      if (!(await this.installations.reserveDelivery(r.installationId, change.dedupeKey))) {
        report.duplicates++;
        continue;
      }
      if (inQuietHours(r.quietHours, r.timeZone, now)) {
        await this.installations.updateDelivery(
          r.installationId,
          change.dedupeKey,
          'skipped_quiet_hours',
        );
        report.skippedQuiet++;
        continue;
      }
      const message = buildMessage(change, m, r.locale);
      if (!message) continue;
      batch.push({ token: r.pushToken, message, installationId: r.installationId });
    }
    if (!batch.length) return;
    const tickets = await this.transport.send(
      batch.map(({ token, message }) => ({ token, message })),
    );
    for (const [i, b] of batch.entries()) {
      const t = tickets[i];
      if (t?.ok) {
        report.sent++;
        await this.installations.updateDelivery(
          b.installationId,
          change.dedupeKey,
          'sent',
          t.ticketId ? { ticketId: t.ticketId } : {},
        );
      } else {
        report.failed++;
        await this.installations.updateDelivery(b.installationId, change.dedupeKey, 'failed', {
          error: t?.error ?? 'no ticket',
        });
        if (t?.tokenInvalid) await this.installations.invalidatePushToken(b.token);
      }
    }
    if (report.failed)
      this.log.warn({ change: change.dedupeKey, failed: report.failed }, 'push failures');
  }
}

export function startDispatchLoop(
  d: NotificationDispatcher,
  log: Logger,
  everyMs = 2_000,
): () => void {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  const loop = async (): Promise<void> => {
    try {
      await d.drain();
    } catch (err) {
      log.error({ err: err instanceof Error ? err.message : String(err) }, 'dispatch failure');
    } finally {
      if (!stopped) timer = setTimeout(loop, everyMs);
    }
  };
  void loop();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
