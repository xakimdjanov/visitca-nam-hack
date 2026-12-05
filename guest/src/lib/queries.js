import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, tokenStore } from './api';
import { KEYS, readJson, writeJson } from './storage';

export const qk = {
  me: ['me'],
  quests: (theme) => ['quests', theme || 'all'],
  quest: (id) => ['quest', id],
  passport: ['passport'],
  ledger: ['ledger'],
  itinerary: ['itinerary'],
  regions: ['regions'],
};

/** Small offline copy for plan / passport (design.md §11: reja va pasport oflayn). */
function cached(name) {
  return readJson(`vn_cache_${name}`, undefined);
}
function remember(name, data) {
  writeJson(`vn_cache_${name}`, data);
  return data;
}
export const clearOfflineCopies = () => ['itinerary', 'passport', 'quests'].forEach((n) => writeJson(`vn_cache_${n}`, null));

export const useMe = (enabled = true) => useQuery({
  queryKey: qk.me,
  queryFn: () => api.get('/me').then((r) => r.user),
  // no token check here: request() creates an anonymous session on SESSION_REQUIRED, and the token may
  // appear after the first render (Bootstrap), which would leave the query disabled forever
  enabled,
  staleTime: 5 * 60_000,
});

export const useQuests = (theme) => useQuery({
  queryKey: qk.quests(theme),
  queryFn: () => api.get('/quests', { theme }).then((r) => (theme ? r : remember('quests', r))),
  initialData: theme ? undefined : cached('quests'),
  initialDataUpdatedAt: 0,
});

/** The user's active quest (progress.status === 'active'), if any. */
export function useActiveQuest() {
  const { data } = useQuests();
  return data?.items?.find((q) => q.progress?.status === 'active') || null;
}

export const useQuest = (id) => useQuery({
  queryKey: qk.quest(id),
  queryFn: () => api.get(`/quests/${id}`),
  enabled: Boolean(id),
});

export const usePassport = () => useQuery({
  queryKey: qk.passport,
  queryFn: () => api.get('/passport').then((r) => remember('passport', r)),
  initialData: cached('passport'),
  initialDataUpdatedAt: 0,
});

export const useItinerary = () => useQuery({
  queryKey: qk.itinerary,
  queryFn: () => api.get('/itineraries/current').then((r) => remember('itinerary', r.itinerary)),
  initialData: cached('itinerary'),
  initialDataUpdatedAt: 0,
});

export const useRegions = () => useQuery({
  queryKey: qk.regions,
  queryFn: () => api.get('/regions').then((r) => r.items),
  staleTime: 60 * 60_000,
});

export const selectedRegion = () => readJson(KEYS.region, null);

/** Invalidate everything that depends on the visitor (after check-in, login, logout). */
export function useRefreshVisitor() {
  const qc = useQueryClient();
  return useCallback(() => Promise.all([
    qc.invalidateQueries({ queryKey: ['quests'] }),
    qc.invalidateQueries({ queryKey: ['quest'] }),
    qc.invalidateQueries({ queryKey: qk.passport }),
    qc.invalidateQueries({ queryKey: qk.ledger }),
    qc.invalidateQueries({ queryKey: qk.itinerary }),
    qc.invalidateQueries({ queryKey: qk.me }),
  ]), [qc]);
}
