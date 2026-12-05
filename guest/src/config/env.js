export const env = {
  // Default: same origin '/api/v1' (Vite proxies it to the backend) — works from a phone / LAN IP too.
  // Production with the API on another domain: VITE_API_URL=https://api.example.uz/api/v1
  apiUrl: (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, ''),
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
};
