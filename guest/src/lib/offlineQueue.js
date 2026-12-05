import { get, set } from 'idb-keyval';
import { api, ApiError, isNetworkError } from './api';

/**
 * Offline check-in queue (FRONTEND_PROMPT A4): IndexedDB, sent one by one when the connection
 * returns. Re-sending is safe — the backend answers "duplicate" for an already confirmed point.
 */
const KEY = 'vn_checkin_queue';
const listeners = new Set();

async function load() {
  try {
    return (await get(KEY)) || [];
  } catch {
    return [];
  }
}
async function save(items) {
  try {
    await set(KEY, items);
  } catch {
    /* IndexedDB unavailable */
  }
  listeners.forEach((fn) => fn(items.length));
}

export const queueSize = async () => (await load()).length;
export function onQueueChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function enqueueCheckIn(body) {
  const items = await load();
  items.push({ id: crypto.randomUUID?.() || String(Date.now()), body, queuedAt: new Date().toISOString() });
  await save(items);
}

let flushing = null;

/** Sends queued check-ins in order. Returns { sent, results }. Stops at the first network error. */
export function flushQueue() {
  if (flushing) return flushing;
  flushing = (async () => {
    let items = await load();
    const results = [];
    let sent = 0;
    while (items.length) {
      const [item] = items;
      try {
        results.push(await api.post('/check-ins', item.body));
        sent += 1;
      } catch (err) {
        if (isNetworkError(err)) break;
        if (err instanceof ApiError && err.code === 'RATE_LIMITED') break;
        results.push({ error: err });
        sent += 1; // definitive answer (e.g. revoked) — drop it from the queue
      }
      items = items.slice(1);
      await save(items);
    }
    return { sent, results };
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}
