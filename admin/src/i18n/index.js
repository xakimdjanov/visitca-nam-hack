import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import uz from './locales/uz';
import ru from './locales/ru';
import en from './locales/en';
import { read, write } from '../lib/storage';
import { setApiLocale } from '../lib/api';

export const LOCALES = ['uz', 'ru', 'en'];
export const LOCALE_NAMES = { uz: 'Oʻzbekcha', ru: 'Русский', en: 'English' };
const KEY = 'vc_locale';

const stored = read(KEY);
const initial = LOCALES.includes(stored) ? stored : 'uz';
setApiLocale(initial);
document.documentElement.lang = initial;

i18n.use(initReactI18next).init({
  resources: { uz: { translation: uz }, ru: { translation: ru }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export async function changeLocale(locale) {
  write(KEY, locale);
  setApiLocale(locale);
  document.documentElement.lang = locale;
  await i18n.changeLanguage(locale);
}

export default i18n;
