import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/** All console times are Asia/Tashkent (UTC+5, no DST). */
export const TZ = 'Asia/Tashkent';
const OFFSET = '+05:00';
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'];
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

/** "Noyabr 2026" · "ноябрь 2026" · "November 2026" for a 'YYYY-MM' key (Intl has no Uzbek month names in most browsers). */
export function fmtMonthKey(key, locale) {
  const [y, m] = key.split('-').map(Number);
  if (locale === 'uz') return `${UZ_MONTHS[m - 1].replace(/^./, (c) => c.toUpperCase())} ${y}`;
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}
const intlLocale = (l) => (l === 'ru' ? 'ru-RU' : l === 'en' ? 'en-GB' : 'uz-Latn-UZ');

export function tashkentParts(value) {
  const d = value instanceof Date ? value : new Date(value);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((p) => [p.type, p.value]));
  return { y: parts.year, m: parts.month, d: parts.day, hh: parts.hour, mm: parts.minute, date: `${parts.year}-${parts.month}-${parts.day}` };
}
export const todayTashkent = () => tashkentParts(new Date()).date;
export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** "YYYY-MM-DD" (Tashkent) -> ISO instant at 00:00 Tashkent. */
export const dayStartIso = (date) => new Date(`${date}T00:00:00${OFFSET}`).toISOString();

/** <input type="datetime-local"> value <-> ISO, interpreted in Tashkent. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const p = tashkentParts(iso);
  return `${p.date}T${p.hh}:${p.mm}`;
}
export function fromLocalInput(value) {
  if (!value) return null;
  return new Date(`${value}:00${OFFSET}`).toISOString();
}

export function fmtDate(value, locale) {
  if (!value) return '—';
  const p = tashkentParts(value);
  if (locale === 'uz') return `${Number(p.d)}-${UZ_MONTHS_SHORT[Number(p.m) - 1]} ${p.y}`;
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}
export function fmtDateTime(value, locale) {
  if (!value) return '—';
  const p = tashkentParts(value);
  return `${fmtDate(value, locale)}, ${p.hh}:${p.mm}`;
}
export const fmtTime = (value) => {
  if (!value) return '—';
  const p = tashkentParts(value);
  return `${p.hh}:${p.mm}`;
};
export const fmtNumber = (n, locale) => (n == null ? '—' : new Intl.NumberFormat(intlLocale(locale)).format(n).replace(/,/g, ' ').replace(/ /g, ' '));

export function fmtRelative(value, locale) {
  const sec = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (locale === 'uz') {
    // Intl.RelativeTimeFormat has no Uzbek data in most browsers ("-37 min").
    if (sec < 60) return 'hozirgina';
    if (sec < 3600) return `${Math.round(sec / 60)} daqiqa oldin`;
    if (sec < 86400) return `${Math.round(sec / 3600)} soat oldin`;
    return fmtDateTime(value, locale);
  }
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto', style: 'short' });
  if (sec < 60) return rtf.format(-sec, 'second');
  if (sec < 3600) return rtf.format(-Math.round(sec / 60), 'minute');
  if (sec < 86400) return rtf.format(-Math.round(sec / 3600), 'hour');
  return fmtDateTime(value, locale);
}

export function useFormat() {
  const { i18n } = useTranslation();
  const l = i18n.language;
  return useMemo(() => ({
    locale: l,
    date: (v) => fmtDate(v, l),
    dateTime: (v) => fmtDateTime(v, l),
    time: fmtTime,
    number: (n) => fmtNumber(n, l),
    relative: (v) => fmtRelative(v, l),
    monthKey: (k) => fmtMonthKey(k, l),
  }), [l]);
}

/** JSONB {uz,ru,en} -> text in the UI language, falling back to uz. */
export const tr = (value, locale) => (value && typeof value === 'object' ? value[locale] || value.uz || value.ru || value.en || '' : value || '');
export function useTr() {
  const { i18n } = useTranslation();
  return (value) => tr(value, i18n.language);
}
