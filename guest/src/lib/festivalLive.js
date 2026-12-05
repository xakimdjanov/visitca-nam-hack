import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import i18n from '../i18n';

/** Festival First colors (FRONTEND_TASK_FESTIVAL §0) — always shown with a text label, never color alone. */
export const CROWD = {
  green: '#16A34A', yellow: '#EAB308', red: '#DC2626', closed: '#475569', unknown: '#94A3B8',
};
export const crowdColor = (s) => CROWD[s] || CROWD.unknown;
export const PARKING_TONE = {
  available: CROWD.green, limited: CROWD.yellow, full: CROWD.red, closed: CROWD.closed, unknown: CROWD.unknown,
};

const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 };
const bySeverity = (a, b) => (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3);
const RETRY_MS = 30000;

/* -------------------------------------------------- cache patches (SSE event -> react-query) */

const replaceById = (list = [], dto) => list.map((x) => (x.id === dto.id ? { ...x, ...dto } : x));
const upsertAlert = (list = [], dto) => [dto, ...list.filter((a) => a.id !== dto.id)].sort(bySeverity);

function apply(qc, fid, type, raw) {
  const { at, ...dto } = raw || {};
  const ownMap = (old) => old?.festival?.id === fid;
  const patchMap = (fn) => qc.setQueriesData({ queryKey: ['festival-map'] }, (old) => (ownMap(old) ? fn(old) : old));
  switch (type) {
    case 'zone.status':
      patchMap((m) => ({ ...m, zones: replaceById(m.zones, dto) }));
      break;
    case 'parking.status':
      patchMap((m) => ({ ...m, parking: replaceById(m.parking, dto) }));
      qc.setQueryData(['parking', fid], (old) => (old ? { ...old, items: replaceById(old.items, dto) } : old));
      break;
    case 'alert.published':
      patchMap((m) => ({ ...m, alerts: upsertAlert(m.alerts, dto) }));
      qc.setQueryData(['alerts', fid], (old) => ({ ...(old || {}), items: upsertAlert(old?.items, dto) }));
      break;
    case 'alert.cancelled':
      patchMap((m) => ({ ...m, alerts: (m.alerts || []).filter((a) => a.id !== dto.id) }));
      qc.setQueryData(['alerts', fid], (old) => (old ? { ...old, items: old.items.filter((a) => a.id !== dto.id) } : old));
      break;
    case 'event.status':
      qc.setQueriesData({ queryKey: ['festival-events'] }, (old) => (old?.items?.some((s) => s.id === dto.id) ? { ...old, items: replaceById(old.items, dto) } : old));
      qc.invalidateQueries({ queryKey: ['festival'], predicate: (q) => q.state.data?.id === fid });
      break;
    default:
  }
}

/* -------------------------------------------------- one shared EventSource per festival */

const channels = new Map(); // fid -> { es, refs, connected, listeners:Set, retry }

function open(ch, fid, qc) {
  const url = api.url(`/festivals/${fid}/live`, { locale: i18n.language });
  const es = new EventSource(url);
  ch.es = es;
  const set = (v) => {
    if (ch.connected === v) return;
    ch.connected = v;
    ch.listeners.forEach((fn) => fn(v));
  };
  es.addEventListener('ready', () => {
    // after a gap, resync everything that may have changed while offline
    if (ch.everConnected) ['festival-map', 'alerts', 'parking', 'festival-events'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    ch.everConnected = true;
    set(true);
  });
  ['zone.status', 'parking.status', 'alert.published', 'alert.cancelled', 'event.status'].forEach((type) => {
    es.addEventListener(type, (e) => {
      try {
        apply(qc, fid, type, JSON.parse(e.data));
      } catch { /* malformed event — ignore, polling resyncs */ }
    });
  });
  es.onerror = () => {
    set(false);
    // 429 / non-SSE answers close the stream for good; reconnect ourselves while polling covers the gap
    if (es.readyState === EventSource.CLOSED && ch.refs > 0) {
      clearTimeout(ch.retry);
      ch.retry = setTimeout(() => { if (ch.refs > 0) open(ch, fid, qc); }, RETRY_MS);
    }
  };
}

/**
 * Live festival updates over SSE (GET /festivals/:id/live, public). Patches the react-query caches
 * ['festival-map'], ['alerts', fid], ['parking', fid], ['festival-events']. Ref-counted: several screens share one
 * connection (backend allows 3 per IP); closed when the last screen unmounts. Returns `connected` —
 * callers poll every 30 s (`livePoll(connected)`) while it is false.
 */
export function useFestivalLive(fid) {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(() => Boolean(fid && channels.get(fid)?.connected));
  useEffect(() => {
    if (!fid || typeof EventSource === 'undefined') return undefined;
    let ch = channels.get(fid);
    if (!ch) {
      ch = { refs: 0, connected: false, listeners: new Set() };
      channels.set(fid, ch);
      open(ch, fid, qc);
    }
    ch.refs += 1;
    ch.listeners.add(setConnected);
    setConnected(ch.connected);
    return () => {
      ch.listeners.delete(setConnected);
      ch.refs -= 1;
      if (ch.refs <= 0) {
        clearTimeout(ch.retry);
        ch.es?.close();
        channels.delete(fid);
      }
    };
  }, [fid, qc]);
  return connected;
}

/** refetchInterval for live data: off while SSE is up, 30 s polling fallback otherwise. */
export const livePoll = (connected) => (connected ? false : RETRY_MS);

/** Minutes since a status was set, for "Yangilandi: N daqiqa oldin". */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
