import { KEYS, readJson, writeJson } from './storage';

/** G-02 answers -> interests / timeBudgetMin / party (keys = backend INTEREST_KEYS). */
export const INTEREST_KEYS = ['history', 'culture', 'nature', 'food', 'craft', 'family', 'festival', 'photo'];
export const TIME_OPTIONS = [
  { key: 'h2_3', minutes: 180 },
  { key: 'half', minutes: 300 },
  { key: 'day', minutes: 600 },
  { key: 'days2', minutes: 1440 },
];
export const PARTY_OPTIONS = [
  { key: 'solo', party: 1 },
  { key: 'couple', party: 2 },
  { key: 'family', party: 4 },
  { key: 'friends', party: 3 },
];

export const getPrefs = () => readJson(KEYS.prefs, null);
export const setPrefs = (prefs) => writeJson(KEYS.prefs, prefs);

/** Body fragment for POST /recommendations/next (the backend rejects unknown fields — no `party` here). */
export function prefsPayload(prefs = getPrefs()) {
  if (!prefs) return {};
  return {
    ...(prefs.interests?.length && { interests: prefs.interests }),
    ...(prefs.timeBudgetMin && { timeBudgetMin: prefs.timeBudgetMin }),
  };
}
