/**
 * Événements de match (chronologie) et événements de changement (diffusion temps réel / notifications).
 */
import type { PersonRef, Side } from './model';
import type { Provenance } from './provenance';

export type GoalKind = 'normal' | 'own_goal' | 'penalty';
export type CardKind = 'yellow' | 'second_yellow' | 'red';
export type VarDecision =
  | 'goal_cancelled'
  | 'goal_confirmed'
  | 'penalty_awarded'
  | 'penalty_cancelled'
  | 'red_card_awarded'
  | 'card_upgraded'
  | 'card_cancelled'
  | 'other';

interface BaseEvent {
  /** Identifiant stable (fourni par la source ou dérivé de façon déterministe). */
  id: string;
  minute: number;
  extraMinute: number | null;
  side: Side;
  provenance: Provenance;
}

export interface GoalEvent extends BaseEvent {
  type: 'goal';
  kind: GoalKind;
  player: PersonRef | null;
  /** Passeur décisif uniquement si fourni par la source. */
  assist: PersonRef | null;
  /** Score après le but, si fourni ou reconstruit sans ambiguïté. */
  scoreAfter: { home: number; away: number } | null;
  /** Annulé ensuite (VAR) : le but reste dans la chronologie, barré. */
  cancelled: boolean;
}

export interface MissedPenaltyEvent extends BaseEvent {
  type: 'missed_penalty';
  player: PersonRef | null;
}

export interface CardEvent extends BaseEvent {
  type: 'card';
  kind: CardKind;
  player: PersonRef | null;
  reason: string | null;
}

export interface SubstitutionEvent extends BaseEvent {
  type: 'substitution';
  playerIn: PersonRef | null;
  playerOut: PersonRef | null;
}

export interface VarEvent extends BaseEvent {
  type: 'var';
  decision: VarDecision;
  player: PersonRef | null;
  detail: string | null;
}

export interface ShootoutKickEvent extends BaseEvent {
  type: 'shootout_kick';
  order: number;
  scored: boolean;
  player: PersonRef | null;
}

export type MatchEvent =
  GoalEvent | MissedPenaltyEvent | CardEvent | SubstitutionEvent | VarEvent | ShootoutKickEvent;

/** Tri chronologique stable. */
export function compareEvents(a: MatchEvent, b: MatchEvent): number {
  return (
    a.minute - b.minute ||
    (a.extraMinute ?? 0) - (b.extraMinute ?? 0) ||
    (a.type === 'shootout_kick' && b.type === 'shootout_kick' ? a.order - b.order : 0) ||
    a.id.localeCompare(b.id)
  );
}

/** Format d'affichage de la minute : 45+2', 90', etc. */
export function formatEventMinute(minute: number, extra: number | null): string {
  return extra && extra > 0 ? `${minute}+${extra}'` : `${minute}'`;
}

// ---------------------------------------------------------------------------------------------
// Événements de changement : produits par le moteur de diff, consommés par le temps réel
// et les notifications.
// ---------------------------------------------------------------------------------------------

export const CHANGE_KINDS = [
  'kickoff',
  'goal',
  'goal_cancelled',
  'penalty_missed',
  'red_card',
  'halftime',
  'second_half_started',
  'extra_time_started',
  'penalty_shootout_started',
  'full_time',
  'lineups_published',
  'postponed',
  'suspended',
  'resumed',
  'abandoned',
  'cancelled',
  'kickoff_time_changed',
] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export interface MatchChange {
  kind: ChangeKind;
  matchId: string;
  /**
   * Clé de déduplication déterministe : deux exécutions du diff sur les mêmes données
   * produisent la même clé ⇒ une notification n'est jamais envoyée deux fois.
   */
  dedupeKey: string;
  occurredAt: string;
  side: Side | null;
  /** Score au moment du changement. */
  score: { home: number | null; away: number | null };
  minute: number | null;
  /** Référence de l'événement source s'il existe. */
  eventId: string | null;
  player: PersonRef | null;
}

/** Préférences de notification (catégories visibles par l'utilisateur). */
export const NOTIFICATION_CATEGORIES = [
  'kickoff',
  'goal',
  'goal_cancelled',
  'penalty',
  'red_card',
  'halftime',
  'full_time',
  'lineups',
  'transfer',
  /** Résumé du matin : une notification par jour avec les matchs de mes équipes. */
  'daily_digest',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export function notificationCategoryOf(kind: ChangeKind): NotificationCategory | null {
  switch (kind) {
    case 'kickoff':
    case 'second_half_started':
    case 'extra_time_started':
      return kind === 'kickoff' ? 'kickoff' : null;
    case 'goal':
      return 'goal';
    case 'goal_cancelled':
      return 'goal_cancelled';
    case 'penalty_missed':
    case 'penalty_shootout_started':
      return 'penalty';
    case 'red_card':
      return 'red_card';
    case 'halftime':
      return 'halftime';
    case 'full_time':
    case 'abandoned':
    case 'cancelled':
    case 'postponed':
      return 'full_time';
    case 'lineups_published':
      return 'lineups';
    case 'suspended':
    case 'resumed':
    case 'kickoff_time_changed':
      return null;
  }
}
