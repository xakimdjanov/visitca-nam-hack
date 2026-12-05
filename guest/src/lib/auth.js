import { api, createSession, tokenStore } from './api';
import { queryClient } from './queryClient';
import { clearOfflineCopies } from './queries';

let googleDisabled = false;
export const isGoogleDisabled = () => googleDisabled;
export const disableGoogle = () => {
  googleDisabled = true;
};

/**
 * POST /auth/google { idToken } with the current guest token. The session token is rotated:
 * the new one from the response replaces it. merge / linkedGuest -> passport was kept.
 */
export async function signInWithGoogle(idToken) {
  const res = await api.post('/auth/google', { idToken });
  if (res?.token) tokenStore.set(res.token);
  await queryClient.invalidateQueries();
  return res;
}

/** POST /auth/logout -> drop token -> new anonymous session. */
export async function signOut() {
  try {
    await api.post('/auth/logout');
  } catch {
    /* session may already be gone */
  }
  tokenStore.clear();
  clearOfflineCopies();
  queryClient.clear();
  await createSession();
}
