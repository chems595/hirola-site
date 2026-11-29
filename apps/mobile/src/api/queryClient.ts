import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 24 * 60 * 60_000,
      retry: (count, err) =>
        !(err instanceof ApiError && (err.kind === 'not_found' || err.kind === 'bad_request')) &&
        count < 2,
      retryDelay: (n) => Math.min(8_000, 800 * 2 ** n),
      refetchOnWindowFocus: true,
      networkMode: 'offlineFirst',
    },
  },
});

/** Cache persisté : consultation hors-ligne des données déjà vues (24 h max). */
export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'pf.query-cache.v1',
  throttleTime: 2_000,
});
export const PERSIST_MAX_AGE = 24 * 60 * 60_000;
