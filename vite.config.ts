/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const BRAND_GREEN = '#2d6342';
const BRAND_CREAM = '#fff8ec';

/**
 * Turns ALLOWED_EMAILS (comma-separated, from .env or a GitHub Actions variable) into SHA-256
 * codes, so only the codes ship in the public site. No VITE_ prefix on purpose: Vite would
 * otherwise copy the plain addresses into the browser code.
 */
function allowedEmailHashes(mode: string): string[] {
  const list = process.env.ALLOWED_EMAILS ?? loadEnv(mode, process.cwd(), '').ALLOWED_EMAILS ?? '';
  return list
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
    .map((email) => createHash('sha256').update(email).digest('hex'));
}

export default defineConfig(({ mode }) => ({
  base: '/BudgetBuddy/',
  define: {
    __ALLOWED_EMAIL_HASHES__: JSON.stringify(mode === 'test' ? [] : allowedEmailHashes(mode)),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'Budget Buddy',
        short_name: 'Budget Buddy',
        description: 'Our household budget, one paycheck at a time.',
        lang: 'en',
        start_url: '/BudgetBuddy/',
        scope: '/BudgetBuddy/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: BRAND_GREEN,
        background_color: BRAND_CREAM,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Only the Latin font files are needed; skip other alphabets to keep the offline download small.
        globIgnores: ['**/*-{latin-ext,cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
}));
