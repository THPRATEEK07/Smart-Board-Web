import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  build: {
    rollupOptions: {
      input: {
        home: resolve(__dirname, 'index.html'),
        board: resolve(__dirname, 'board/index.html'),
        slides: resolve(__dirname, 'slides/index.html'),
        teachers: resolve(__dirname, 'teachers/index.html'),
        maths: resolve(__dirname, 'maths/index.html'),
        annotatePdf: resolve(__dirname, 'annotate-pdf/index.html'),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Never auto-reload mid-lesson. Prompt user calmly instead.
      registerType: 'prompt',
      includeAssets: [
        'favicon-32.png',
        'apple-touch-icon.png',
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-512.png',
        'logo.png',
        'wavesites.png',
        'og-image.png',
      ],
      manifest: {
        name: 'SKETORA',
        short_name: 'SKETORA',
        description: 'Offline-ready digital smartboard and online whiteboard for teachers by Wavesites.',
        theme_color: '#FAD02C',
        background_color: '#EEF0F4',
        display: 'standalone',
        start_url: `${base}board/`,
        icons: [
          {
            src: `${base}icon-192.png`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${base}icon-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${base}icon-maskable-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: null,
        globPatterns: ['**/*.{js,mjs,css,html,png,woff,woff2,ttf}'],
        globIgnores: ['models/**', 'ort/**', '**/*.wasm', '**/*.onnx', '**/ort-wasm*'],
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
