/** Tiny app-wide signal: "the visitor just got value" (stamp, 2+ plan stops) -> offer G-32. */
const EVENT = 'vn:value';
export const emitValue = (reason) => window.dispatchEvent(new CustomEvent(EVENT, { detail: reason }));
export function onValue(fn) {
  const handler = (e) => fn(e.detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
