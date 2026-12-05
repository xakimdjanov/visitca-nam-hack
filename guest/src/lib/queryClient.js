import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 24 * 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      // never retry 4xx or rate limits; one retry for flaky networks
      retry: (count, err) => err instanceof ApiError && (err.code === 'NETWORK_ERROR' || err.status >= 500) && err.status !== 503 && count < 1,
    },
    mutations: { retry: false },
  },
});
