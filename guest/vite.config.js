import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Phones on the LAN need HTTPS for the camera (getUserMedia): `npm run dev:https` -> https://<LAN-IP>:3000
const HTTPS = process.env.HTTPS === '1';

const API_PROXY = {
  '/api': {
    // backend (dev); override with VITE_PROXY_TARGET
    target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:4000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [
    react(),
    ...(HTTPS ? [basicSsl({ name: 'namangan365-dev' })] : []),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Namangan 365',
        short_name: 'Namangan 365',
        description: 'VISITCA · Namangan 365 — festival, quest, pasport va reja',
        lang: 'uz',
        start_url: '/',
        display: 'standalone',
        background_color: '#0A6E78',
        theme_color: '#0A6E78',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/images/'),
            handler: 'CacheFirst',
            options: { cacheName: 'images', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            // catalogue photos resized by Vercel Image Optimization (same origin)
            urlPattern: ({ url }) => url.pathname.startsWith('/_vercel/image'),
            handler: 'CacheFirst',
            options: { cacheName: 'photos', expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 30 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith('tile.openstreetmap.org'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'osm-tiles', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 7 } },
          },
        ],
      },
    }),
  ],
  // `/api` is proxied to the backend, so the app works from any host (phone on LAN, 127.0.0.1, IPv6)
  server: { port: 3000, strictPort: true, host: true, proxy: API_PROXY },
  preview: { port: 3000, strictPort: true, host: true, proxy: API_PROXY },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          query: ['@tanstack/react-query'],
          i18n: ['i18next', 'react-i18next'],
        },
      },
    },
  },
});
