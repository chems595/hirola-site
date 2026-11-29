/**
 * Statut normalisé d'une rencontre, indépendant du fournisseur.
 * Les adaptateurs traduisent les codes propriétaires vers ces valeurs.
 */
export const MATCH_STATUSES = [
  'scheduled', // programmé, heure connue
  'time_tbd', // date connue, heure à définir
  'first_half',
  'halftime',
  'second_half',
  'extra_time_break', // pause avant / pendant prolongations
  'extra_time',
  'penalty_shootout',
  'suspended', // arrêté par l'arbitre, reprise possible
  'interrupted', // interruption (météo, incidents), reprise possible
  'finished',
  'finished_after_extra_time',
  'finished_after_penalties',
  'postponed',
  'cancelled',
  'abandoned',
  'awarded', // résultat sur tapis vert
  'walkover',
  'live_unknown_phase', // le fournisseur indique « en cours » sans préciser la période
  'unknown',
] as const;

export type MatchStatus = (typeof MATCH_STATUSES)[number];

/** Catégorie d'affichage (onglets « En direct / À venir / Terminés »). */
export type MatchStatusCategory = 'live' | 'upcoming' | 'finished' | 'off';

const CATEGORY: Record<MatchStatus, MatchStatusCategory> = {
  scheduled: 'upcoming',
  time_tbd: 'upcoming',
  first_half: 'live',
  halftime: 'live',
  second_half: 'live',
  extra_time_break: 'live',
  extra_time: 'live',
  penalty_shootout: 'live',
  suspended: 'live',
  interrupted: 'live',
  live_unknown_phase: 'live',
  finished: 'finished',
  finished_after_extra_time: 'finished',
  finished_after_penalties: 'finished',
  awarded: 'finished',
  walkover: 'finished',
  postponed: 'off',
  cancelled: 'off',
  abandoned: 'off',
  unknown: 'off',
};

export function statusCategory(status: MatchStatus): MatchStatusCategory {
  return CATEGORY[status];
}

export function isLive(status: MatchStatus): boolean {
  return CATEGORY[status] === 'live';
}

/** Le chronomètre tourne-t-il (minute de jeu pertinente) ? */
export function isClockRunning(status: MatchStatus): boolean {
  return (
    status === 'first_half' ||
    status === 'second_half' ||
    status === 'extra_time' ||
    status === 'live_unknown_phase'
  );
}

/**
 * Statut terminal : plus aucune évolution attendue en temps réel.
 * La synchronisation passe alors en mode « réconciliation » puis s'arrête.
 * `postponed` n'est pas terminal : une nouvelle date peut être publiée.
 */
export function isTerminal(status: MatchStatus): boolean {
  return (
    status === 'finished' ||
    status === 'finished_after_extra_time' ||
    status === 'finished_after_penalties' ||
    status === 'cancelled' ||
    status === 'abandoned' ||
    status === 'awarded' ||
    status === 'walkover'
  );
}

/** Ordre de progression utilisé pour détecter des régressions de statut suspectes. */
const PROGRESSION: Partial<Record<MatchStatus, number>> = {
  time_tbd: 0,
  scheduled: 0,
  first_half: 1,
  halftime: 2,
  second_half: 3,
  extra_time_break: 4,
  extra_time: 5,
  penalty_shootout: 6,
  finished: 7,
  finished_after_extra_time: 7,
  finished_after_penalties: 7,
};

/**
 * Une transition qui fait « reculer » un match (ex. terminé → 2e mi-temps) est suspecte :
 * elle est acceptée (le fournisseur peut corriger une erreur) mais signalée dans les logs
 * et ne déclenche pas de notification « début de match ».
 */
export function isStatusRegression(previous: MatchStatus, next: MatchStatus): boolean {
  const a = PROGRESSION[previous];
  const b = PROGRESSION[next];
  return a !== undefined && b !== undefined && b < a;
}
