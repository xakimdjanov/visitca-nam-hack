/** localStorage wrappers that never throw (private mode, blocked storage). */
export function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw;
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}
export function readJson(key, fallback = null) {
  const raw = read(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
export const writeJson = (key, value) => write(key, value == null ? null : JSON.stringify(value));

export const KEYS = {
  token: 'vn_token',
  locale: 'vn_locale',
  prefs: 'vn_prefs',
  onboardingDone: 'onboardingDone',
  welcomeDismissed: 'vn_welcome_dismissed',
  personalizeDismissed: 'vn_personalize_dismissed',
  savePromptAt: 'vn_save_prompt_at',
  exploreView: 'vn_explore_view',
  recentSearches: 'vn_recent_searches',
  theme: 'vn_theme',
  visits: 'vn_visits',
  permissions: 'vn_permissions',
  region: 'vn_region',
  dismissedAlerts: 'vn_dismissed_alerts',
};
