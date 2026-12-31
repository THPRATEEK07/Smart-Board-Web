import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Never auto-reload mid-lesson (see deployment.md). Prompt user calmly instead.
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'SKETORA',
        short_name: 'SKETORA',
        description: 'Offline-ready digital smartboard and online whiteboard for teachers by Wavesites.',
        theme_color: '#F8CE2A',
        background_color: '#EEF0F4',
        display: 'standalone',
        start_url: base,
        icons: [
          {
            src: `${base}icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,woff,woff2,ttf}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
  },
});
