import type {
  CompetitionPage,
  CompetitionSummary,
  DayMatches,
  HeadToHead,
  Match,
  MatchDetail,
  NewsItem,
  Player,
  SearchResults,
  TeamPage,
} from '@pf/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSettings } from '@/state/settings';
import { api } from './client';

export const qk = {
  day: (date: string, tz: string) => ['day', date, tz] as const,
  match: (id: string) => ['match', id] as const,
  h2h: (id: string) => ['h2h', id] as const,
  competitions: () => ['competitions'] as const,
  competition: (id: string) => ['competition', id] as const,
  team: (id: string) => ['team', id] as const,
  player: (id: string) => ['player', id] as const,
  search: (q: string) => ['search', q] as const,
  live: () => ['live'] as const,
  news: (teamId?: string, competitionId?: string) =>
    ['news', teamId ?? '', competitionId ?? ''] as const,
};

/** Intervalles de secours (le temps réel passe normalement par WebSocket). */
function useIntervals() {
  const saver = useSettings((s) => s.dataSaver);
  return { live: saver ? 60_000 : 30_000, idle: saver ? 10 * 60_000 : 5 * 60_000 };
}

export function useDayMatches(date: string, tz: string) {
  const iv = useIntervals();
  return useQuery({
    queryKey: qk.day(date, tz),
    queryFn: () => api.get<DayMatches>(`/v1/matches?date=${date}&tz=${encodeURIComponent(tz)}`),
    placeholderData: keepPreviousData,
    refetchInterval: (q) =>
      q.state.data?.data.matches.some((m) => isLiveStatus(m)) ? iv.live : iv.idle,
  });
}

export function useMatch(id: string) {
  const iv = useIntervals();
  return useQuery({
    queryKey: qk.match(id),
    queryFn: () => api.get<MatchDetail>(`/v1/matches/${encodeURIComponent(id)}`),
    refetchInterval: (q) =>
      q.state.data && isLiveStatus(q.state.data.data.match) ? iv.live : false,
  });
}

export const useHeadToHead = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: qk.h2h(id),
    queryFn: () => api.get<HeadToHead>(`/v1/matches/${encodeURIComponent(id)}/h2h`),
    enabled,
    staleTime: 30 * 60_000,
  });

export const useCompetitions = () =>
  useQuery({
    queryKey: qk.competitions(),
    queryFn: () => api.get<CompetitionSummary[]>('/v1/competitions'),
    staleTime: 30 * 60_000,
  });

export const useCompetition = (id: string) =>
  useQuery({
    queryKey: qk.competition(id),
    queryFn: () => api.get<CompetitionPage>(`/v1/competitions/${encodeURIComponent(id)}`),
    staleTime: 60_000,
  });

export const useTeam = (id: string) =>
  useQuery({
    queryKey: qk.team(id),
    queryFn: () => api.get<TeamPage>(`/v1/teams/${encodeURIComponent(id)}`),
    staleTime: 2 * 60_000,
  });

export const usePlayer = (id: string) =>
  useQuery({
    queryKey: qk.player(id),
    queryFn: () => api.get<Player>(`/v1/players/${encodeURIComponent(id)}`),
    staleTime: 10 * 60_000,
  });

export const useSearch = (q: string) =>
  useQuery({
    queryKey: qk.search(q),
    queryFn: () => api.get<SearchResults>(`/v1/search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  });

export const useLiveMatches = () => {
  const iv = useIntervals();
  return useQuery({
    queryKey: qk.live(),
    queryFn: () => api.get<Match[]>('/v1/matches/live'),
    refetchInterval: iv.live,
  });
};

function isLiveStatus(m: Match): boolean {
  return [
    'first_half',
    'halftime',
    'second_half',
    'extra_time_break',
    'extra_time',
    'penalty_shootout',
    'suspended',
    'interrupted',
    'live_unknown_phase',
  ].includes(m.status);
}

export const useNews = (filter: { teamId?: string; competitionId?: string } = {}) =>
  useQuery({
    queryKey: qk.news(filter.teamId, filter.competitionId),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (filter.teamId) qs.set('teamId', filter.teamId);
      if (filter.competitionId) qs.set('competitionId', filter.competitionId);
      const q = qs.toString();
      return api.get<NewsItem[]>(`/v1/news${q ? `?${q}` : ''}`);
    },
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
  });
