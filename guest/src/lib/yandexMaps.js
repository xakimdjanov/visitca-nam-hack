import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/**
 * Public map settings from GET /config: { provider: 'yandex' | 'osm', apiKey, lang, center, zoom }.
 * The Yandex key is public by design (restricted by HTTP Referer in the Yandex console) and is never
 * stored in the frontend build — it always comes from the backend.
 */
export function useMapConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: () => api.get('/config'),
    staleTime: 30 * 60_000,
    select: (c) => c?.maps || null,
  });
}

let loading = null;

function inject(apiKey, lang) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://api-maps.yandex.ru/v3/?apikey=${encodeURIComponent(apiKey)}&lang=${encodeURIComponent(lang || 'ru_RU')}`;
    s.async = true;
    const timer = setTimeout(() => reject(new Error('YMAPS_TIMEOUT')), 15000);
    s.onload = () => {
      if (!window.ymaps3) { clearTimeout(timer); reject(new Error('YMAPS_MISSING')); return; }
      window.ymaps3.ready.then(() => { clearTimeout(timer); resolve(window.ymaps3); }, (e) => { clearTimeout(timer); reject(e); });
    };
    s.onerror = () => { clearTimeout(timer); reject(new Error('YMAPS_LOAD')); };
    s.dataset.ymaps = lang;
    document.head.appendChild(s);
  });
}

/** Loads Yandex Maps JS API v3 once; resolves window.ymaps3 when ready, rejects on error / timeout. */
export function loadYmaps3({ apiKey, lang }) {
  if (window.ymaps3) return window.ymaps3.ready.then(() => window.ymaps3);
  if (loading) return loading;
  const first = lang || 'ru_RU';
  loading = inject(apiKey, first)
    // a locale the API does not serve (e.g. uz_UZ) -> one retry in Russian
    .catch((e) => (first !== 'ru_RU' ? inject(apiKey, 'ru_RU') : Promise.reject(e)))
    .catch((e) => {
      loading = null; // allow a retry on the next mount
      throw e;
    });
  return loading;
}
