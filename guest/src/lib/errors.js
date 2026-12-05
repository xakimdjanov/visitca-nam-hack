import { ApiError } from './api';

/**
 * User-facing text for an error. The backend message is already localized (§2 Xavfsizlik) —
 * technical details are never shown; network / unknown cases use our i18n texts.
 */
export function errorText(err, t) {
  if (err instanceof ApiError) {
    if (err.code === 'NETWORK_ERROR') return t('errors.network');
    if (err.serverMessage) return err.serverMessage;
    if (err.status === 503) return t('errors.unavailable');
    if (err.status === 404) return t('errors.notFound');
  }
  return t('errors.generic');
}

export const fieldErrors = (err) =>
  Object.fromEntries((err?.details?.fields || []).map((f) => [f.field, f.message]));
