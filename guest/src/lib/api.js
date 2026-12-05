import { env } from '../config/env';
import { KEYS, read, write } from './storage';

/** Error model: { error: { code, message, hint, ...details } } -> ApiError (FRONTEND_PROMPT §4). */
export class ApiError extends Error {
  constructor(code, status, message, details = {}, hint = null) {
    super(message || code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.hint = hint;
    this.serverMessage = message || null;
  }
}

export const isNetworkError = (err) => err instanceof ApiError && err.code === 'NETWORK_ERROR';

export const tokenStore = {
  get: () => read(KEYS.token),
  set: (token) => write(KEYS.token, token),
  clear: () => write(KEYS.token, null),
};

let apiLocale = 'uz';
export const setApiLocale = (locale) => {
  apiLocale = locale;
};

function buildUrl(path, query) {
  const url = new URL(env.apiUrl + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === false) return;
      url.searchParams.set(key, Array.isArray(value) ? value.join(',') : String(value));
    });
  }
  return url.toString();
}

async function rawRequest(method, path, { query, body, signal, auth = true } = {}) {
  const headers = { Accept: 'application/json', 'Accept-Language': apiLocale };
  const token = auth ? tokenStore.get() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, credentials: 'include', signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('NETWORK_ERROR', 0, null);
  }
  if (res.status === 204) return null;
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const data = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    const { code, message, hint, ...details } = data?.error || {};
    const fallbackCode = res.status === 503 ? 'SERVICE_UNAVAILABLE' : res.status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR';
    throw new ApiError(code || fallbackCode, res.status, message, details, hint);
  }
  return data;
}

let sessionPromise = null;

/** POST /sessions — anonymous session; concurrent callers share one request. */
export function createSession(locale = apiLocale) {
  if (!sessionPromise) {
    sessionPromise = rawRequest('POST', '/sessions', { body: { locale } })
      .then((data) => {
        if (data?.token) tokenStore.set(data.token);
        return data;
      })
      .finally(() => {
        sessionPromise = null;
      });
  }
  return sessionPromise;
}

export async function ensureSession(locale) {
  if (tokenStore.get()) return null;
  return createSession(locale);
}

/**
 * Request with silent session recovery: 401 SESSION_REQUIRED -> new anonymous session,
 * then the request is retried exactly once (FRONTEND_PROMPT A1).
 */
export async function request(method, path, options = {}) {
  try {
    return await rawRequest(method, path, options);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && err.code === 'SESSION_REQUIRED' && options.auth !== false) {
      tokenStore.clear();
      await createSession();
      return rawRequest(method, path, options);
    }
    throw err;
  }
}

export const api = {
  get: (path, query, opts) => request('GET', path, { ...opts, query }),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
  url: buildUrl,
};
