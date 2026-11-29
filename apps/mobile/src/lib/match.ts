/** Règles d'affichage d'un match (statut, minute, vainqueur), indépendantes de l'UI. */
import { displayedMinute, isLive, periodEndFor, statusCategory, type Match } from '@pf/domain';
import type { TFunction } from 'i18next';

export type StatusTone = 'live' | 'muted' | 'warning' | 'neutral';

export interface StatusDisplay {
  label: string;
  tone: StatusTone;
  /** Minute de jeu (ex. « 67' », « 45+2' ») si le chronomètre tourne. */
  minute: string | null;
}

export function statusDisplay(
  m: Match,
  t: TFunction,
  now: Date,
  kickoffLabel: string,
): StatusDisplay {
  switch (m.status) {
    case 'scheduled':
      return { label: kickoffLabel, tone: 'neutral', minute: null };
    case 'time_tbd':
      return { label: t('status.tbd'), tone: 'muted', minute: null };
    case 'halftime':
      return { label: t('status.halftime'), tone: 'live', minute: null };
    case 'extra_time_break':
      return { label: t('status.etBreak'), tone: 'live', minute: null };
    case 'penalty_shootout':
      return { label: t('status.penalties'), tone: 'live', minute: null };
    case 'suspended':
    case 'interrupted':
      return { label: t('status.suspended'), tone: 'warning', minute: null };
    case 'finished':
      return { label: t('status.ft'), tone: 'muted', minute: null };
    case 'finished_after_extra_time':
      return { label: t('status.aet'), tone: 'muted', minute: null };
    case 'finished_after_penalties':
      return { label: t('status.pen'), tone: 'muted', minute: null };
    case 'postponed':
      return { label: t('status.postponed'), tone: 'warning', minute: null };
    case 'cancelled':
      return { label: t('status.cancelled'), tone: 'warning', minute: null };
    case 'abandoned':
      return { label: t('status.abandoned'), tone: 'warning', minute: null };
    case 'awarded':
      return { label: t('status.awarded'), tone: 'muted', minute: null };
    case 'walkover':
      return { label: t('status.walkover'), tone: 'muted', minute: null };
    case 'unknown':
      return { label: t('status.unknown'), tone: 'muted', minute: null };
    default: {
      if (!m.clock) return { label: t('status.live'), tone: 'live', minute: null };
      // Extrapolation douce entre deux synchronisations, plafonnée à la fin de période.
      const end = periodEndFor(m.status, m.clock.elapsed);
      if (m.clock.extra)
        return { label: '', tone: 'live', minute: `${m.clock.elapsed}+${m.clock.extra}'` };
      const d = displayedMinute(m.clock.elapsed, m.clock.measuredAt, now, end);
      return { label: '', tone: 'live', minute: d.overflow ? `${d.minute}+'` : `${d.minute}'` };
    }
  }
}

export function hasScore(m: Match): boolean {
  return m.score.current.home !== null && m.score.current.away !== null;
}

export function isWinner(m: Match, side: 'home' | 'away'): boolean {
  return statusCategory(m.status) === 'finished' && m.winner === side;
}

export { isLive };
