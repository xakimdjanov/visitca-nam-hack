import { env } from '../config/env';

/** Error model: { error: { code, message, hint, ...details } } (FRONTEND_PROMPT §4). */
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

const ADMIN_KEY = 'vc_admin_token';
const APPLICANT_KEY = 'vc_applicant_token';
let memoryToken = null;

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

/**
 * Console token: memory + sessionStorage; "Meni eslab qol" -> localStorage (B1).
 * Applicant token (aud "applicant") lives separately and only talks to /applications.
 */
export const adminToken = {
  get: () => memoryToken || safe(() => sessionStorage.getItem(ADMIN_KEY)) || safe(() => localStorage.getItem(ADMIN_KEY)),
  set(token, remember) {
    memoryToken = token;
    safe(() => (remember ? localStorage : sessionStorage).setItem(ADMIN_KEY, token));
    safe(() => (remember ? sessionStorage : localStorage).removeItem(ADMIN_KEY));
  },
  isRemembered: () => Boolean(safe(() => localStorage.getItem(ADMIN_KEY))),
  clear() {
    memoryToken = null;
    safe(() => sessionStorage.removeItem(ADMIN_KEY));
    safe(() => localStorage.removeItem(ADMIN_KEY));
  },
};
export const applicantToken = {
  get: () => safe(() => localStorage.getItem(APPLICANT_KEY)),
  set: (token) => safe(() => localStorage.setItem(APPLICANT_KEY, token)),
  clear: () => safe(() => localStorage.removeItem(APPLICANT_KEY)),
};

let locale = 'uz';
export const setApiLocale = (l) => {
  locale = l;
};

const listeners = new Set();
/** Fired when a request made with a console token gets 401 -> "Sessiya tugagan". */
export const onUnauthorized = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function buildUrl(path, query) {
  const url = new URL(env.apiUrl + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    });
  }
  return url.toString();
}

/**
 * token: 'admin' (default) | 'applicant' | false. Returns parsed JSON, or a Blob with { blob: true }.
 * body may be FormData (multipart) — then Content-Type is left to the browser.
 */
export async function request(method, path, { query, body, token = 'admin', signal, blob = false } = {}) {
  const headers = { Accept: blob ? '*/*' : 'application/json', 'Accept-Language': locale };
  const bearer = token === 'admin' ? adminToken.get() : token === 'applicant' ? applicantToken.get() : null;
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('NETWORK_ERROR', 0, null);
  }
  if (res.ok && blob) return res.blob();
  if (res.status === 204) return null;
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const data = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    const { code, message, hint, ...details } = data?.error || {};
    const fallback = res.status === 503 ? 'SERVICE_UNAVAILABLE' : res.status === 404 ? 'NOT_FOUND' : res.status === 403 ? 'FORBIDDEN' : 'INTERNAL_ERROR';
    const error = new ApiError(code || fallback, res.status, message, details, hint);
    if (res.status === 401 && bearer && token === 'admin') listeners.forEach((fn) => fn(error));
    throw error;
  }
  return data;
}

export const api = {
  get: (p, query, o) => request('GET', p, { ...o, query }),
  post: (p, body, o) => request('POST', p, { ...o, body }),
  patch: (p, body, o) => request('PATCH', p, { ...o, body }),
  del: (p, o) => request('DELETE', p, o),
  blob: (p, o) => request('GET', p, { ...o, blob: true }),
};

/** Upload with progress (XHR — fetch has no upload progress). */
export function uploadWithProgress(url, { method = 'POST', body, headers = {}, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        /* S3 returns empty / XML */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      const { code, message, hint, ...details } = data?.error || {};
      return reject(new ApiError(code || 'UPLOAD_FAILED', xhr.status, message, details, hint));
    };
    xhr.onerror = () => reject(new ApiError('NETWORK_ERROR', 0, null));
    xhr.send(body);
  });
}
