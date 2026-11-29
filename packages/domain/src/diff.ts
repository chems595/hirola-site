/**
 * Moteur de diff : compare deux instantanés d'un match et produit les changements notables.
 *
 * Propriétés garanties (testées) :
 * - Déterminisme : mêmes entrées ⇒ mêmes changements et mêmes clés de déduplication.
 * - Idempotence : rejouer un instantané identique ne produit aucun changement.
 * - Aucun changement inventé : un but n'est émis que si le score augmente ET/OU qu'un événement
 *   « but » nouveau apparaît ; un but annulé n'est émis que sur décision VAR ou baisse du score.
 */
import type { GoalEvent, MatchChange, MatchEvent } from './events';
import type { Match, PersonRef, Side } from './model';
import { isLive, isStatusRegression, type MatchStatus } from './status';

export interface MatchSnapshot {
  match: Match;
  events: MatchEvent[];
  hasLineups: boolean;
  /**
   * `false` si les détails (événements, compositions) n'ont jamais été récupérés pour cet
   * instantané. Dans ce cas, des événements « nouveaux » dans l'instantané suivant sont en réalité
   * historiques : ils ne doivent JAMAIS déclencher de notification (défaut : `true`).
   */
  detailsKnown?: boolean;
}

function change(
  next: Match,
  kind: MatchChange['kind'],
  dedupeKey: string,
  now: string,
  extra: Partial<Pick<MatchChange, 'side' | 'eventId' | 'player'>> = {},
): MatchChange {
  return {
    kind,
    matchId: next.id,
    dedupeKey: `${next.id}:${dedupeKey}`,
    occurredAt: now,
    side: extra.side ?? null,
    score: { home: next.score.current.home, away: next.score.current.away },
    minute: next.clock?.elapsed ?? null,
    eventId: extra.eventId ?? null,
    player: extra.player ?? null,
  };
}

const STATUS_CHANGE: Partial<Record<MatchStatus, MatchChange['kind']>> = {
  halftime: 'halftime',
  second_half: 'second_half_started',
  extra_time: 'extra_time_started',
  penalty_shootout: 'penalty_shootout_started',
  finished: 'full_time',
  finished_after_extra_time: 'full_time',
  finished_after_penalties: 'full_time',
  postponed: 'postponed',
  suspended: 'suspended',
  interrupted: 'suspended',
  abandoned: 'abandoned',
  cancelled: 'cancelled',
};

export function diffMatch(
  prev: MatchSnapshot | null,
  next: MatchSnapshot,
  now: Date = new Date(),
): MatchChange[] {
  const at = now.toISOString();
  const m = next.match;
  const changes: MatchChange[] = [];

  if (!prev) {
    // Premier instantané connu : on ne rejoue pas l'historique sous forme de notifications.
    return changes;
  }

  const p = prev.match;
  const detailsKnown = prev.detailsKnown !== false;

  // --- Statut ---------------------------------------------------------------------------------
  if (p.status !== m.status && !isStatusRegression(p.status, m.status)) {
    const wasPreMatch = p.status === 'scheduled' || p.status === 'time_tbd';
    if (wasPreMatch && isLive(m.status)) {
      changes.push(change(m, 'kickoff', 'status:kickoff', at));
    }
    if ((p.status === 'suspended' || p.status === 'interrupted') && isLive(m.status)) {
      changes.push(change(m, 'resumed', `status:resumed:${p.updatedAt}`, at));
    }
    const kind = STATUS_CHANGE[m.status];
    // Le coup d'envoi direct en 2e période (données manquées) ne doit pas produire « 2e mi-temps ».
    if (kind && !(wasPreMatch && kind === 'second_half_started')) {
      // Les suspensions peuvent survenir plusieurs fois : la clé inclut l'horodatage source.
      const repeatable = kind === 'suspended';
      changes.push(change(m, kind, `status:${kind}${repeatable ? `:${m.updatedAt}` : ''}`, at));
    }
  }

  if (p.kickoff !== m.kickoff && (m.status === 'scheduled' || m.status === 'time_tbd')) {
    changes.push(change(m, 'kickoff_time_changed', `kickoff:${m.kickoff}`, at));
  }

  // --- Buts --------------------------------------------------------------------------------------
  const prevGoals = new Map(
    prev.events.filter((e): e is GoalEvent => e.type === 'goal').map((e) => [e.id, e]),
  );
  const newGoalEvents = next.events.filter(
    (e): e is GoalEvent => e.type === 'goal' && !e.cancelled && !prevGoals.has(e.id),
  );

  const delta = (side: Side): number => (m.score.current[side] ?? 0) - (p.score.current[side] ?? 0);

  for (const side of ['home', 'away'] as const) {
    const d = delta(side);
    const sideEvents = newGoalEvents.filter((e) => e.side === side);
    if (d > 0) {
      // Associer au mieux chaque incrément à un événement but (buteur), sinon émettre sans buteur.
      for (let i = 0; i < d; i++) {
        const goalsAfter = (p.score.current[side] ?? 0) + i + 1;
        // Attribution prudente : correspondance exacte du score si connue ; sinon, seulement si
        // l'historique des événements est connu. Jamais de buteur deviné.
        const ev =
          sideEvents.find((e) => e.scoreAfter?.[side] === goalsAfter) ??
          (detailsKnown ? sideEvents.filter((e) => e.scoreAfter === null)[i] : undefined);
        // Avec un identifiant d'événement, la clé est stable même si le diff est rejoué depuis un
        // autre instantané ; sinon elle inclut la version du match (un but annulé puis un nouveau
        // but au même score ne doivent pas partager la même clé).
        const key = ev ? `goal:event:${ev.id}` : `goal:${side}:${goalsAfter}:${m.updatedAt}`;
        changes.push(
          change(m, 'goal', key, at, {
            side,
            eventId: ev?.id ?? null,
            player: ev?.player ?? null,
          }),
        );
      }
    } else if (d < 0) {
      // Baisse du score : but annulé (VAR) ou correction du fournisseur.
      const goalsBefore = p.score.current[side] ?? 0;
      const alreadyAnnounced = (n: number): boolean =>
        prev.events.some(
          (e) => e.type === 'goal' && e.cancelled && e.side === side && e.scoreAfter?.[side] === n,
        );
      for (let n = goalsBefore; n > goalsBefore + d; n--) {
        if (alreadyAnnounced(n)) continue;
        changes.push(
          change(m, 'goal_cancelled', `goal_cancelled:${side}:${n}:${m.updatedAt}`, at, { side }),
        );
      }
    }
  }

  // But annulé signalé par un événement AVANT que le score ne baisse. Si le score a déjà baissé
  // (dans ce diff ou un précédent), la notification a déjà été émise : on ne double pas.
  for (const e of next.events) {
    if (e.type !== 'goal' || !e.cancelled) continue;
    const before = prevGoals.get(e.id);
    const scoreStillCounts =
      e.scoreAfter !== null && (m.score.current[e.side] ?? 0) >= e.scoreAfter[e.side];
    if (detailsKnown && before && !before.cancelled && delta(e.side) >= 0 && scoreStillCounts) {
      changes.push(
        change(m, 'goal_cancelled', `goal_cancelled:event:${e.id}`, at, {
          side: e.side,
          eventId: e.id,
          player: e.player,
        }),
      );
    }
  }

  // --- Autres événements nouveaux -----------------------------------------------------------
  const prevIds = new Set(prev.events.map((e) => e.id));
  for (const e of detailsKnown ? next.events : []) {
    if (prevIds.has(e.id)) continue;
    if (e.type === 'card' && (e.kind === 'red' || e.kind === 'second_yellow')) {
      changes.push(
        change(m, 'red_card', `red:${e.id}`, at, { side: e.side, eventId: e.id, player: e.player }),
      );
    } else if (e.type === 'missed_penalty') {
      changes.push(
        change(m, 'penalty_missed', `pen_missed:${e.id}`, at, {
          side: e.side,
          eventId: e.id,
          player: e.player,
        }),
      );
    }
  }

  // --- Compositions ----------------------------------------------------------------------------
  // Compositions : toujours pertinentes avant le coup d'envoi ; après, seulement si l'on
  // connaissait déjà l'état précédent (sinon ce serait une annonce historique).
  const preMatch = m.status === 'scheduled' || m.status === 'time_tbd';
  if ((detailsKnown || preMatch) && !prev.hasLineups && next.hasLineups) {
    changes.push(change(m, 'lineups_published', 'lineups', at));
  }

  return changes;
}

/** Joueur à mettre en avant dans une notification (nom ou « but » générique). */
export function describePlayer(p: PersonRef | null): string | null {
  return p?.name ?? null;
}
