import { useEffect, useRef, useState } from 'react';
import { adminToken, buildUrl } from './api';

/** Festival First enums (backend config/constants) and status colors (FRONTEND_TASK_FESTIVAL §0). */
export const CROWD_STATUSES = ['green', 'yellow', 'red', 'closed', 'unknown'];
export const CROWD = {
  green: '#16A34A', yellow: '#EAB308', red: '#DC2626', closed: '#475569', unknown: '#94A3B8',
};
export const crowdColor = (s) => CROWD[s] || CROWD.unknown;
export const POI_TYPES = ['entry', 'exit', 'stage', 'cafe', 'wc', 'medical', 'parking', 'info', 'qr_point'];
export const PARKING_STATUSES = ['available', 'limited', 'full', 'closed', 'unknown'];
export const PARKING_COLOR = {
  available: CROWD.green, limited: CROWD.yellow, full: CROWD.red, closed: CROWD.closed, unknown: CROWD.unknown,
};
export const ALERT_CATEGORIES = ['weather', 'crowd', 'transport', 'safety', 'schedule', 'general'];
export const ALERT_SEVERITY = ['info', 'warning', 'critical'];
export const INCIDENT_CATEGORIES = ['lost_item', 'medical', 'crowding', 'cleanliness', 'safety', 'facility', 'other'];
export const INCIDENT_STATUSES = ['new', 'assigned', 'in_progress', 'resolved', 'closed'];

export const FESTIVAL_EVENTS = ['zone.status', 'alert.published', 'alert.cancelled', 'parking.status', 'event.status', 'incident.created', 'incident.updated'];

/* -------------------------------------------------- one shared console stream */

const listeners = new Set();
const stateListeners = new Set();
let es = null;
let state = 'idle';

function setState(next) {
  state = next;
  stateListeners.forEach((fn) => fn(next));
}

function connect() {
  const token = adminToken.get();
  if (!token || es) return;
  es = new EventSource(buildUrl('/admin/events/stream', { access_token: token }));
  setState('connecting');
  es.addEventListener('ready', () => setState('live'));
  es.onopen = () => setState('live');
  es.onerror = () => setState(es?.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting');
  FESTIVAL_EVENTS.forEach((type) => es.addEventListener(type, (e) => {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return; // malformed event
    }
    listeners.forEach((fn) => fn(type, msg));
  }));
}

function disconnectIfIdle() {
  if (listeners.size || stateListeners.size || !es) return;
  es.close();
  es = null;
  setState('idle');
}

/**
 * Festival events from SSE /admin/events/stream (backend scopes them to the admin's festivals):
 * handler(type, { festivalId, priority, at, data }). One EventSource shared by every screen. Returns the state:
 * 'connecting' | 'live' | 'reconnecting' | 'closed'.
 */
export function useFestivalStream(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  const [s, setS] = useState(state);
  useEffect(() => {
    const fn = (type, msg) => ref.current?.(type, msg);
    listeners.add(fn);
    stateListeners.add(setS);
    connect();
    setS(state);
    return () => {
      listeners.delete(fn);
      stateListeners.delete(setS);
      disconnectIfIdle();
    };
  }, []);
  return s;
}

/** Short two-tone beep for high-priority incidents (Web Audio — no asset). */
export function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [880, 660].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.value = 0.08;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.15);
    });
    setTimeout(() => ctx.close(), 800);
  } catch { /* audio blocked */ }
}

/** Polygon centroid (area-weighted) of a ring [[lng, lat], ...]; falls back to the average. */
export function ringCenter(ring) {
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-12) {
    const n = pts.length || 1;
    return { lng: pts.reduce((s, p) => s + p[0], 0) / n, lat: pts.reduce((s, p) => s + p[1], 0) / n };
  }
  a *= 0.5;
  return { lng: Number((cx / (6 * a)).toFixed(7)), lat: Number((cy / (6 * a)).toFixed(7)) };
}
