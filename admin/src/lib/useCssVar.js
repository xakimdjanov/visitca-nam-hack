import { useState } from 'react';

/** Resolved CSS custom properties for SVG charts (presentation attributes can't use var()). Console is light only. */
export function useCssVars(names) {
  const [vars] = useState(() => Object.fromEntries(names.map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim()])));
  return vars;
}
