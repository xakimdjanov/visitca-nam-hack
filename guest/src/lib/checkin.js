import { api, ApiError, isNetworkError } from './api';
import { enqueueCheckIn } from './offlineQueue';

const CODE_RE = /^[A-HJ-KM-NP-Z2-9]{6,9}$/;

/**
 * What a scanned QR / typed text means:
 *  { kind: 'checkpoint', code } — /c/<code>
 *  { kind: 'entry', code }      — /q/<code>
 *  { kind: 'code', code }       — bare short code (manual entry, kind unknown -> resolve)
 *  { kind: 'token', token }     — signed token
 *  null                          — not ours
 */
export function parseScan(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const m = url.pathname.match(/\/(c|q)\/([^/?#]+)/);
    if (m) return { kind: m[1] === 'c' ? 'checkpoint' : 'entry', code: decodeURIComponent(m[2]).toUpperCase() };
    return null;
  } catch {
    /* not a URL */
  }
  const upper = text.toUpperCase().replace(/[\s-]/g, '');
  if (CODE_RE.test(upper)) return { kind: 'code', code: upper };
  if (/^[\w.-]{20,100}$/.test(text)) return { kind: 'token', token: text };
  return null;
}

/** Route for an entry QR resolve result. */
export const entryRoute = (r) => (r.targetType === 'festival' ? `/festivals/${r.id}` : `/places/${r.slug}`);

/**
 * POST /check-ins. Offline -> queued (sent later, toast "Aloqa tiklandi"). Returns
 *  { status: 'done', data } | { status: 'queued' } | { status: 'error', error }
 */
export async function submitCheckIn({ shortCode, token, questId, autoStart }) {
  const body = {
    ...(token ? { token } : { shortCode }),
    ...(questId && { questId }),
    ...(autoStart && { autoStart: true }),
  };
  if (!navigator.onLine) {
    await enqueueCheckIn({ ...body, autoStart: true });
    return { status: 'queued' };
  }
  try {
    return { status: 'done', data: await api.post('/check-ins', body) };
  } catch (error) {
    if (isNetworkError(error)) {
      await enqueueCheckIn({ ...body, autoStart: true });
      return { status: 'queued' };
    }
    return { status: 'error', error: error instanceof ApiError ? error : new ApiError('INTERNAL_ERROR', 500, null) };
  }
}
