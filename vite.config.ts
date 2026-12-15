/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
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

/** The date and short code of the change being published, shown on the More page as the app version. */
function appVersion(mode: string): { date: string; commit: string } {
  if (mode === 'test') return { date: '2026-12-15', commit: 'test' };
  const fromGit = (command: string) => {
    try {
      return execSync(command, { encoding: 'utf8' }).trim();
    } catch {
      return '';
    }
  };
  return {
    date: fromGit('git log -1 --format=%cs') || new Date().toISOString().slice(0, 10),
    commit: process.env.GITHUB_SHA?.slice(0, 7) || fromGit('git rev-parse --short HEAD') || 'local',
  };
}

export default defineConfig(({ mode }) => ({
  base: '/BudgetBuddy/',
  define: {
    __ALLOWED_EMAIL_HASHES__: JSON.stringify(mode === 'test' ? [] : allowedEmailHashes(mode)),
    __APP_VERSION__: JSON.stringify(appVersion(mode)),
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
