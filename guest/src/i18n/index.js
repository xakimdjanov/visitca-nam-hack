import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import uz from './locales/uz';
import ru from './locales/ru';
import en from './locales/en';
import { KEYS, read, write } from '../lib/storage';
import { api, setApiLocale, tokenStore } from '../lib/api';
import { queryClient } from '../lib/queryClient';

export const LOCALES = ['uz', 'ru', 'en'];
/** Language names are written in their own language, no flags (OB-01). */
export const LOCALE_NAMES = { uz: 'Oʻzbekcha', ru: 'Русский', en: 'English' };

export const storedLocale = () => {
  const v = read(KEYS.locale);
  return LOCALES.includes(v) ? v : null;
};

export function detectLocale() {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'uz'];
  for (const l of langs) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (LOCALES.includes(code)) return code;
  }
  return 'uz';
}

const initial = storedLocale() || detectLocale();
setApiLocale(initial);
document.documentElement.lang = initial;

i18n.use(initReactI18next).init({
  resources: { uz: { translation: uz }, ru: { translation: ru }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/**
 * Switch language: UI immediately, localStorage.vn_locale, PATCH /me, Query cache cleared
 * so content comes back in the new language (FRONTEND_PROMPT A1).
 */
export async function changeLocale(locale, { persistRemote = true } = {}) {
  write(KEYS.locale, locale);
  setApiLocale(locale);
  document.documentElement.lang = locale;
  await i18n.changeLanguage(locale);
  queryClient.clear();
  if (persistRemote && tokenStore.get()) {
    api.patch('/me', { locale }).catch(() => {});
  }
}

export default i18n;
