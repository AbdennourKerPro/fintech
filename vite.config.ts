/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Servi à la racine de fin.abdennour.tech.
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['finance-icon.svg', 'finance-touch-icon.png'],
      manifest: {
        name: 'Finance',
        short_name: 'Finance',
        description: 'Outil personnel pour investir chaque mois et retirer ses gains',
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        background_color: '#0e0f11',
        theme_color: '#0e0f11',
        icons: [
          { src: 'finance-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'finance-icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'finance-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
