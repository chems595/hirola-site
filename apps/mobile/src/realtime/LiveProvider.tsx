import type { ApiEnvelope, DayMatches, LiveTopic, Match, MatchChange, MatchDetail, ServerMessage } from '@pf/domain';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { WS_URL } from '@/lib/config';
import { useSettings } from '@/state/settings';
import { LiveClient, type ConnectionState } from './LiveClient';

interface LiveStatus {
  connection: ConnectionState;
  providerHealthy: boolean | null;
  /** Dernier changement notable par match (anime la ligne du match). */
  lastChange: Record<string, MatchChange>;
  setConnection: (c: ConnectionState) => void;
  setProvider: (h: boolean) => void;
  pushChange: (c: MatchChange) => void;
}

export const useLiveStatus = create<LiveStatus>((set) => ({
  connection: 'idle',
  providerHealthy: null,
  lastChange: {},
  setConnection: (connection) => set({ connection }),
  setProvider: (providerHealthy) => set({ providerHealthy }),
  pushChange: (c) => set((s) => ({ lastChange: { ...s.lastChange, [c.matchId]: c } })),
}));

/** Applique une mise à jour poussée aux caches existants (aucun appel réseau). */
export function applyMatchUpdate(qc: QueryClient, match: Match, lastSyncedAt: string): void {
  qc.setQueriesData<ApiEnvelope<DayMatches>>({ queryKey: ['day'] }, (old) => {
    if (!old) return old;
    const idx = old.data.matches.findIndex((m) => m.id === match.id);
    if (idx === -1) return old;
    const matches = old.data.matches.slice();
    matches[idx] = match;
    return { ...old, data: { ...old.data, matches }, meta: { ...old.meta, lastSyncedAt } };
  });
  qc.setQueryData<ApiEnvelope<MatchDetail>>(['match', match.id], (old) =>
    old ? { ...old, data: { ...old.data, match }, meta: { ...old.meta, lastSyncedAt } } : old,
  );
}

const LiveContext = createContext<LiveClient | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const dataSaver = useSettings((s) => s.dataSaver);
  const clientRef = useRef<LiveClient | null>(null);
  if (!clientRef.current) {
    clientRef.current = new LiveClient({
      url: WS_URL,
      onState: (s) => useLiveStatus.getState().setConnection(s),
      onMessage: (m: ServerMessage) => {
        const st = useLiveStatus.getState();
        if (m.type === 'match') applyMatchUpdate(qc, m.match, m.lastSyncedAt);
        else if (m.type === 'change') {
          st.pushChange(m.change);
          // Nouveaux événements : rafraîchit le centre de match s'il est en cache.
          void qc.invalidateQueries({ queryKey: ['match', m.change.matchId] });
        } else if (m.type === 'provider_status') st.setProvider(m.healthy);
      },
    });
  }
  const client = clientRef.current;

  useEffect(() => {
    if (dataSaver) {
      client.stop();
      return;
    }
    client.start();
    // Économie de batterie : pas de socket en arrière-plan.
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? client.start() : client.stop()));
    return () => {
      sub.remove();
      client.stop();
    };
  }, [client, dataSaver]);

  return <LiveContext.Provider value={client}>{children}</LiveContext.Provider>;
}

/** Abonne l'écran courant à un sujet temps réel tant qu'il est monté. */
export function useLiveTopic(topic: LiveTopic | null): void {
  const client = useContext(LiveContext);
  useEffect(() => {
    if (!client || !topic) return;
    return client.subscribe(topic);
  }, [client, topic]);
}

