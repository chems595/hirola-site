/**
 * Textes des notifications (7 langues prioritaires). Seules des informations SOURCÉES sont
 * utilisées : pas de buteur ⇒ message sans buteur, jamais un nom deviné.
 */
import { formatEventMinute, type Match, type MatchChange } from '@pf/domain';

export type Lang = 'fr' | 'en' | 'es' | 'de' | 'it' | 'pt' | 'ar';
export const SUPPORTED_LANGS: Lang[] = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ar'];

export function langOf(locale: string): Lang {
  const l = locale.slice(0, 2).toLowerCase();
  return (SUPPORTED_LANGS as string[]).includes(l) ? (l as Lang) : 'en';
}

type Templates = Record<
  | 'kickoff'
  | 'goal'
  | 'goal_cancelled'
  | 'penalty_missed'
  | 'red_card'
  | 'halftime'
  | 'full_time'
  | 'lineups'
  | 'postponed'
  | 'abandoned'
  | 'cancelled'
  | 'penalty_shootout',
  string
>;

const T: Record<Lang, Templates & { goalFor: string }> = {
  fr: {
    kickoff: "Coup d'envoi",
    goal: 'But !',
    goalFor: 'But pour {team}',
    goal_cancelled: 'But annulé',
    penalty_missed: 'Penalty manqué',
    red_card: 'Carton rouge',
    halftime: 'Mi-temps',
    full_time: 'Fin du match',
    lineups: 'Compositions officielles disponibles',
    postponed: 'Match reporté',
    abandoned: 'Match arrêté définitivement',
    cancelled: 'Match annulé',
    penalty_shootout: 'Séance de tirs au but',
  },
  en: {
    kickoff: 'Kick-off',
    goal: 'Goal!',
    goalFor: 'Goal for {team}',
    goal_cancelled: 'Goal disallowed',
    penalty_missed: 'Penalty missed',
    red_card: 'Red card',
    halftime: 'Half-time',
    full_time: 'Full-time',
    lineups: 'Official line-ups are out',
    postponed: 'Match postponed',
    abandoned: 'Match abandoned',
    cancelled: 'Match cancelled',
    penalty_shootout: 'Penalty shoot-out',
  },
  es: {
    kickoff: 'Comienza el partido',
    goal: '¡Gol!',
    goalFor: 'Gol de {team}',
    goal_cancelled: 'Gol anulado',
    penalty_missed: 'Penalti fallado',
    red_card: 'Tarjeta roja',
    halftime: 'Descanso',
    full_time: 'Final del partido',
    lineups: 'Alineaciones oficiales disponibles',
    postponed: 'Partido aplazado',
    abandoned: 'Partido suspendido definitivamente',
    cancelled: 'Partido cancelado',
    penalty_shootout: 'Tanda de penaltis',
  },
  de: {
    kickoff: 'Anpfiff',
    goal: 'Tor!',
    goalFor: 'Tor für {team}',
    goal_cancelled: 'Tor aberkannt',
    penalty_missed: 'Elfmeter verschossen',
    red_card: 'Rote Karte',
    halftime: 'Halbzeit',
    full_time: 'Abpfiff',
    lineups: 'Offizielle Aufstellungen verfügbar',
    postponed: 'Spiel verlegt',
    abandoned: 'Spiel abgebrochen',
    cancelled: 'Spiel abgesagt',
    penalty_shootout: 'Elfmeterschießen',
  },
  it: {
    kickoff: "Calcio d'inizio",
    goal: 'Gol!',
    goalFor: 'Gol del {team}',
    goal_cancelled: 'Gol annullato',
    penalty_missed: 'Rigore sbagliato',
    red_card: 'Cartellino rosso',
    halftime: 'Intervallo',
    full_time: 'Fine partita',
    lineups: 'Formazioni ufficiali disponibili',
    postponed: 'Partita rinviata',
    abandoned: 'Partita sospesa definitivamente',
    cancelled: 'Partita annullata',
    penalty_shootout: 'Calci di rigore',
  },
  pt: {
    kickoff: 'Início do jogo',
    goal: 'Golo!',
    goalFor: 'Golo do {team}',
    goal_cancelled: 'Golo anulado',
    penalty_missed: 'Penálti falhado',
    red_card: 'Cartão vermelho',
    halftime: 'Intervalo',
    full_time: 'Fim do jogo',
    lineups: 'Escalações oficiais disponíveis',
    postponed: 'Jogo adiado',
    abandoned: 'Jogo interrompido definitivamente',
    cancelled: 'Jogo cancelado',
    penalty_shootout: 'Desempate por penáltis',
  },
  ar: {
    kickoff: 'انطلاق المباراة',
    goal: 'هدف!',
    goalFor: 'هدف لـ {team}',
    goal_cancelled: 'إلغاء هدف',
    penalty_missed: 'ركلة جزاء ضائعة',
    red_card: 'بطاقة حمراء',
    halftime: 'نهاية الشوط الأول',
    full_time: 'نهاية المباراة',
    lineups: 'التشكيلات الرسمية متاحة',
    postponed: 'تأجيل المباراة',
    abandoned: 'إيقاف المباراة نهائياً',
    cancelled: 'إلغاء المباراة',
    penalty_shootout: 'ركلات الترجيح',
  },
};

export interface PushMessage {
  title: string;
  body: string;
  /** Regroupement par match dans le centre de notifications. */
  threadId: string;
  data: { matchId: string; kind: MatchChange['kind']; url: string };
}

export function buildMessage(
  change: MatchChange,
  match: Match,
  locale: string,
): PushMessage | null {
  const lang = langOf(locale);
  const t = T[lang];
  const score = `${match.home.shortName} ${change.score.home ?? '-'}–${change.score.away ?? '-'} ${match.away.shortName}`;
  const minute = change.minute !== null ? ` · ${formatEventMinute(change.minute, null)}` : '';
  const team = change.side ? match[change.side].shortName : null;
  let title: string;
  switch (change.kind) {
    case 'goal':
      title = team ? t.goalFor.replace('{team}', team) : t.goal;
      break;
    case 'goal_cancelled':
    case 'penalty_missed':
    case 'red_card':
    case 'kickoff':
    case 'halftime':
    case 'full_time':
    case 'lineups_published':
    case 'postponed':
    case 'abandoned':
    case 'cancelled':
    case 'penalty_shootout_started': {
      const key =
        change.kind === 'lineups_published'
          ? 'lineups'
          : change.kind === 'penalty_shootout_started'
            ? 'penalty_shootout'
            : change.kind;
      title = t[key];
      break;
    }
    default:
      return null;
  }
  const who = change.player?.name
    ? `${change.player.name}${minute}\n`
    : minute
      ? `${minute.slice(3)}\n`
      : '';
  // Données fictives : le titre l'indique explicitement (jamais confondu avec un vrai résultat).
  if (match.provenance.source === 'demo') title = `[DEMO] ${title}`;
  return {
    title,
    body: `${who}${score}`,
    threadId: `match-${match.id}`,
    data: { matchId: match.id, kind: change.kind, url: `projetfootball://match/${match.id}` },
  };
}

/** Heures calmes « HH:mm–HH:mm » dans le fuseau de l'utilisateur (gère le passage de minuit). */
export function inQuietHours(
  quiet: { start: string; end: string } | null,
  timeZone: string,
  now: Date,
): boolean {
  if (!quiet) return false;
  let local: string;
  try {
    local = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
  } catch {
    return false;
  }
  const { start, end } = quiet;
  return start <= end ? local >= start && local < end : local >= start || local < end;
}
