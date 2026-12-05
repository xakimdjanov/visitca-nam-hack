export const env = {
  // Default: same origin '/api/v1' (Vite proxies it to the backend) — works from a phone / LAN IP too.
  // Production with the API on another domain: VITE_API_URL=https://api.example.uz/api/v1
  apiUrl: (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, ''),
  publicWebUrl: (import.meta.env.VITE_PUBLIC_WEB_URL || 'http://localhost:3000').replace(/\/$/, ''),
};
/** API origin (for relative URLs like /api/v1/qr/..../image). */
export const apiOrigin = new URL(env.apiUrl, window.location.origin).origin;
