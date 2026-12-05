import { MapPin, Confetti, Flag, Compass, Mountains } from '@phosphor-icons/react';

/** Enums mirror backend config/constants.js. */
export const ENUMS = {
  locationCategories: ['history', 'religion', 'park', 'market', 'craft', 'museum', 'gastronomy', 'accommodation', 'nature', 'leisure'],
  experienceCategories: ['gastronomy', 'craft', 'culture', 'family', 'photo', 'city_walk'],
  natureCategories: ['mountain', 'picnic', 'eco', 'agro', 'family', 'trekking'],
  festivalCategories: ['flowers', 'food', 'music', 'craft', 'culture', 'sport', 'other'],
  questThemes: ['history', 'food', 'park', 'festival', 'family'],
  priceStatus: ['verified', 'estimate', 'unknown'],
  difficulty: ['easy', 'medium', 'hard'],
  natureFormats: ['half_day', 'full_day', 'multi_day'],
  transportModes: ['walk', 'taxi', 'public', 'car'],
  taskTypes: ['qr', 'question', 'photo'],
  sessionKinds: ['stage', 'fair', 'exhibition', 'workshop', 'other'],
  sessionStatus: ['scheduled', 'changed', 'cancelled'],
  locales: ['uz', 'ru', 'en'],
};

/** Per-resource settings: statuses, guest URL, category enum, icon. */
export const RESOURCES = {
  locations: { icon: MapPin, categoryEnum: 'locationCategories', entityType: 'location', guestPath: (e) => `/places/${e.slug}`, statuses: ['draft', 'review', 'published', 'archived'] },
  festivals: { icon: Confetti, categoryEnum: 'festivalCategories', entityType: 'festival', guestPath: (e) => `/festivals/${e.id}`, statuses: ['draft', 'review', 'published', 'finished', 'cancelled', 'archived'] },
  quests: { icon: Flag, categoryEnum: 'questThemes', categoryField: 'theme', entityType: 'quest', guestPath: (e) => `/quests/${e.id}`, statuses: ['draft', 'review', 'published', 'archived'] },
  experiences: { icon: Compass, categoryEnum: 'experienceCategories', entityType: 'experience', guestPath: (e) => `/experiences/${e.id}`, statuses: ['draft', 'review', 'published', 'archived'] },
  nature: { icon: Mountains, categoryEnum: 'natureCategories', entityType: 'nature', guestPath: (e) => `/nature/${e.id}`, statuses: ['draft', 'review', 'published', 'archived'] },
};

/** Uzbek Latin / Cyrillic -> URL slug (backend: ^[a-z0-9-]{2,120}$). */
export function slugify(text) {
  const map = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
  };
  return String(text || '')
    .toLowerCase()
    .replace(/[ʻʼ‘’'`]/g, '')
    .replace(/[а-яёўқғҳ]/g, (c) => map[c] ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export const emptyI18n = () => ({ uz: '', ru: '', en: '' });
export const fromI18n = (v) => ({ uz: v?.uz || '', ru: v?.ru || '', en: v?.en || '' });
/** Form i18n -> API: trimmed, empty locales dropped; all empty -> {} on update, omitted on create. */
export function toI18n(v, isNew) {
  const out = {};
  ['uz', 'ru', 'en'].forEach((l) => {
    const s = (v?.[l] || '').trim();
    if (s) out[l] = s;
  });
  if (!Object.keys(out).length) return isNew ? undefined : {};
  return out;
}
export const numOrNull = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
export const hhmm = (v) => (v ? String(v).slice(0, 5) : '');
