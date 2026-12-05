import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API_PROXY = {
  '/api': {
    // backend (dev); override with VITE_PROXY_TARGET
    target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:4000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, host: true, proxy: API_PROXY },
  preview: { port: 5173, strictPort: true, host: true, proxy: API_PROXY },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          query: ['@tanstack/react-query', '@tanstack/react-table'],
          forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
          i18n: ['i18next', 'react-i18next'],
        },
      },
    },
  },
});
