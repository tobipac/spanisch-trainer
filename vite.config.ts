/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { precacheGlobPatterns, pwaManifest } from './src/config/pwa.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

export default defineConfig({
  define: {
    // Kein Build-Datum im Code: sonst wäre jeder Deploy (auch nur Doku) eine „neue Version“
    // und die App zeigte „Update verfügbar“, obwohl sich nichts geändert hat.
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': Kein automatisches Neuladen mitten in einer Session (SPEC.md Abschnitt 10).
      registerType: 'prompt',
      injectRegister: false,
      // Icons, Favicon und Manifest erfasst bereits globPatterns – nicht doppelt vorab speichern.
      includeManifestIcons: false,
      manifest: pwaManifest,
      workbox: {
        globPatterns: precacheGlobPatterns,
        navigateFallback: 'index.html',
        // Schnittstellen des Servers nie aus dem Cache beantworten
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // Push-Nachrichten anzeigen und beim Antippen die App öffnen (public/push-sw.js)
        importScripts: ['push-sw.js'],
        // Audio-Clips nicht vorab (≈ 40 MB), sondern beim ersten Abspielen speichern – danach offline
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/audio/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-clips',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 6000 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    // Die Wortpakete sind bewusst im Haupt-Bundle (offline sofort verfügbar); daher höhere Warnschwelle.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
  },
});
