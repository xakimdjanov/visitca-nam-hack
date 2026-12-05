import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/** Formatting rules — design.md §5 "Formatlash". Time is always Asia/Tashkent. */
export const TZ = 'Asia/Tashkent';
const NNBSP = ' ';

const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'];
const UZ_WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

const UNITS = {
  uz: { som: 'so‘m', thousand: 'ming', m: 'm', km: 'km', min: 'daq', h: 'soat', decimal: ',' },
  ru: { som: 'сум', thousand: 'тыс.', m: 'м', km: 'км', min: 'мин', h: 'ч', decimal: ',' },
  en: { som: 'UZS', thousand: 'k', m: 'm', km: 'km', min: 'min', h: 'h', decimal: '.' },
};
const unitsOf = (locale) => UNITS[locale] || UNITS.uz;
const intlLocale = (locale) => (locale === 'ru' ? 'ru-RU' : locale === 'en' ? 'en-GB' : 'uz-Latn-UZ');

/** Calendar parts of a moment in Tashkent. Accepts ISO datetime or YYYY-MM-DD. */
export function tashkentParts(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return { year: y, month: m, day: d, weekday, hour: 0, minute: 0, date: value };
  }
  const date = value instanceof Date ? value : new Date(value);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return {
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), weekday,
    hour: Number(parts.hour), minute: Number(parts.minute), date: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

export const todayTashkent = () => tashkentParts(new Date()).date;
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function fmtTime(value) {
  if (!value) return '';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const p = tashkentParts(value);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/** "Shanba, 5-dekabr" · "5 декабря, суббота" · "Sat, 5 Dec" */
export function fmtDate(value, locale, { weekday = false, year = false, short = false } = {}) {
  if (!value) return '';
  const p = tashkentParts(value);
  if (locale === 'uz') {
    const month = short ? UZ_MONTHS_SHORT[p.month - 1] : UZ_MONTHS[p.month - 1];
    let s = `${p.day}-${month}`;
    if (year) s = `${p.year}-yil ${s}`;
    // Figma G-01: "Shanba, 5-dekabr" — weekday first, capitalized.
    return weekday ? `${UZ_WEEKDAYS[p.weekday].replace(/^./, (c) => c.toUpperCase())}, ${s}` : s;
  }
  const date = new Date(Date.UTC(p.year, p.month - 1, p.day, 12));
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: 'UTC', day: 'numeric', month: short ? 'short' : 'long', ...(weekday && { weekday: short ? 'short' : 'long' }), ...(year && { year: 'numeric' }),
  }).format(date);
}

export function fmtMonth(dateStr, locale) {
  const p = tashkentParts(dateStr);
  if (locale === 'uz') return `${p.year}-yil ${UZ_MONTHS[p.month - 1]}`;
  const s = new Intl.DateTimeFormat(intlLocale(locale), { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(p.year, p.month - 1, 15)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Month name only (1..12), e.g. season ranges. */
export function fmtMonthName(month, locale) {
  if (locale === 'uz') return UZ_MONTHS[month - 1];
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: 'UTC', month: 'long' }).format(new Date(Date.UTC(2000, month - 1, 15)));
}

/** "5–7-dekabr" or "30-noyabr – 2-dekabr" */
export function fmtDateRange(start, end, locale) {
  if (!start) return '';
  if (!end) return fmtDate(start, locale);
  const a = tashkentParts(start);
  const b = tashkentParts(end);
  if (a.date === b.date) return fmtDate(start, locale);
  if (a.month === b.month && a.year === b.year) {
    if (locale === 'uz') return `${a.day}–${b.day}-${UZ_MONTHS[a.month - 1]}`;
    if (locale === 'ru') return `${a.day}–${fmtDate(end, locale)}`;
    return `${a.day}–${fmtDate(end, locale)}`;
  }
  return `${fmtDate(start, locale)} – ${fmtDate(end, locale)}`;
}

function groupDigits(n, locale) {
  const sep = locale === 'en' ? ',' : NNBSP;
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** 25 000 so‘m · UZS 25,000 */
export function fmtMoney(amount, locale) {
  const u = unitsOf(locale);
  if (locale === 'en') return `UZS ${groupDigits(amount, locale)}`;
  return `${groupDigits(amount, locale)}${NNBSP}${u.som}`;
}

/** 40–80 ming so‘m · 40–80 тыс. сум · UZS 40,000–80,000 */
export function fmtMoneyRange(min, max, locale) {
  if (max == null || max === min) return fmtMoney(min, locale);
  const u = unitsOf(locale);
  if (locale === 'en') return `UZS ${groupDigits(min, locale)}–${groupDigits(max, locale)}`;
  if (min >= 1000 && max >= 1000 && min % 1000 === 0 && max % 1000 === 0) {
    return `${groupDigits(min / 1000, locale)}–${groupDigits(max / 1000, locale)} ${u.thousand} ${u.som}`;
  }
  return `${groupDigits(min, locale)}–${groupDigits(max, locale)}${NNBSP}${u.som}`;
}

/** Truth layer: unknown price never becomes 0 or "Free" (design.md §5). Returns { text, status }. */
export function fmtPrice(price, locale, t) {
  if (!price || price.status === 'unknown' || price.min == null) return { text: t('trust.priceUnknown'), status: 'unknown' };
  if (price.isFree) return { text: t('price.free'), status: price.status };
  const text = fmtMoneyRange(price.min, price.max, locale);
  return { text: price.status === 'estimate' ? `≈ ${text}` : text, status: price.status };
}

export function fmtDistanceKm(km, locale) {
  if (km == null) return '';
  const u = unitsOf(locale);
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)}${NNBSP}${u.m}`;
  const v = km < 10 ? km.toFixed(1) : String(Math.round(km));
  return `${v.replace('.', u.decimal)}${NNBSP}${u.km}`;
}
export const fmtDistanceM = (m, locale) => (m == null ? '' : fmtDistanceKm(m / 1000, locale));

export function fmtDuration(minutes, locale, { estimate = false } = {}) {
  if (minutes == null) return '';
  const u = unitsOf(locale);
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  let s;
  if (h === 0) s = `${m} ${u.min}`;
  else if (m === 0) s = `${h} ${u.h}`;
  else s = `${h} ${u.h} ${m} ${u.min}`;
  return estimate ? `≈ ${s}` : s;
}

export const deviceInTashkent = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz === TZ || tz === 'Asia/Samarkand';
  } catch {
    return true;
  }
};

/** Formatters bound to the current UI language. */
export function useFormat() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  return useMemo(() => ({
    locale,
    t,
    time: fmtTime,
    date: (v, o) => fmtDate(v, locale, o),
    month: (v) => fmtMonth(v, locale),
    monthName: (m) => fmtMonthName(m, locale),
    dateRange: (a, b) => fmtDateRange(a, b, locale),
    money: (n) => fmtMoney(n, locale),
    moneyRange: (a, b) => fmtMoneyRange(a, b, locale),
    price: (p) => fmtPrice(p, locale, t),
    km: (v) => fmtDistanceKm(v, locale),
    meters: (v) => fmtDistanceM(v, locale),
    duration: (m, o) => fmtDuration(m, locale, o),
  }), [locale, t]);
}
