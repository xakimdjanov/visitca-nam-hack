import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

/**
 * Per-page <title>, description, canonical and Open Graph tags (Google renders the SPA and reads them).
 * The shell resets the defaults on every navigation (layout effect, runs first); a page then calls
 * useSeo({ title, description, image }) once its data is there.
 */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://visitca-trip.uz').replace(/\/$/, '');
const SITE = 'Namangan 365';
const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;
const DEFAULTS = {
  uz: {
    title: 'Namangan 365 — festivallar, joylar va questlar | VISITCA',
    description: 'Namangan viloyati sayohat qo‘llanmasi: Gullar festivali va boshqa tadbirlar, tarixiy joylar, tabiat, questlar va QR pasport.',
  },
  ru: {
    title: 'Namangan 365 — фестивали, места и квесты | VISITCA',
    description: 'Путеводитель по Наманганской области: Фестиваль цветов и другие события, исторические места, природа, квесты и QR-паспорт.',
  },
  en: {
    title: 'Namangan 365 — festivals, places and quests | VISITCA',
    description: 'Travel guide to the Namangan region: the Flower Festival and other events, historic places, nature, quests and a QR passport.',
  },
};
const OG_LOCALE = { uz: 'uz_UZ', ru: 'ru_RU', en: 'en_US' };

function setTag(selector, create, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(create.tag);
    Object.entries(create.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}
const meta = (name, content) => setTag(`meta[name="${name}"]`, { tag: 'meta', attrs: { name } }, 'content', content);
const prop = (property, content) => setTag(`meta[property="${property}"]`, { tag: 'meta', attrs: { property } }, 'content', content);

const clip = (s, n = 160) => {
  const text = String(s || '').replace(/\s+/g, ' ').trim();
  return text.length > n ? `${text.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : text;
};

function apply({ title, description, image, path, type = 'website' }) {
  const d = DEFAULTS[i18n.language] || DEFAULTS.uz;
  const fullTitle = title ? `${title} · ${SITE}` : d.title;
  const desc = clip(description) || d.description;
  const url = `${SITE_URL}${path}`;
  const img = /^https?:\/\//.test(image || '') ? image : DEFAULT_IMAGE;
  document.title = fullTitle;
  meta('description', desc);
  setTag('link[rel="canonical"]', { tag: 'link', attrs: { rel: 'canonical' } }, 'href', url);
  prop('og:type', type);
  prop('og:title', fullTitle);
  prop('og:description', desc);
  prop('og:url', url);
  prop('og:image', img);
  prop('og:locale', OG_LOCALE[i18n.language] || 'uz_UZ');
  meta('twitter:title', fullTitle);
  meta('twitter:description', desc);
  meta('twitter:image', img);
}

/** Shell: defaults for the current path (pages without useSeo get the site title, not the previous page's). */
export function useSeoDefaults() {
  const { pathname } = useLocation();
  const { i18n: { language } } = useTranslation();
  useLayoutEffect(() => { apply({ path: pathname }); }, [pathname, language]);
}

/** Page: call with the loaded entity; nothing happens until a title is known. */
export function useSeo({ title, description, image, type } = {}) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (title) apply({ title, description, image, path: pathname, type });
  }, [title, description, image, type, pathname]);
}
