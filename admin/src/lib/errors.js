import { ApiError } from './api';

/** Backend message is already localized; technical details are never shown (§2). */
export function errorText(err, t) {
  if (err instanceof ApiError) {
    if (err.code === 'NETWORK_ERROR') return t('errors.network');
    if (err.serverMessage) return err.serverMessage;
    if (err.status === 503) return t('errors.unavailable');
    if (err.status === 404) return t('errors.notFound');
    if (err.status === 403) return t('errors.forbidden');
  }
  return t('errors.generic');
}

/** VALIDATION_ERROR details.fields -> { field: message } (nested paths kept as "a.b"). */
export const fieldErrors = (err) => Object.fromEntries((err?.details?.fields || []).map((f) => [f.field, f.message]));
