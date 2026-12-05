import { api } from './api';
import { env } from '../config/env';

let scriptPromise = null;
let clientIdPromise = null;

/** Public client id: VITE_GOOGLE_CLIENT_ID, otherwise GET /config (public by design). */
export function getGoogleClientId() {
  if (env.googleClientId) return Promise.resolve(env.googleClientId);
  if (!clientIdPromise) {
    clientIdPromise = api.get('/config').then((c) => c?.auth?.googleClientId || null).catch(() => null);
  }
  return clientIdPromise;
}

export function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve(window.google);
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('gis'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}
