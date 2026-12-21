/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { catalogPlugin } from './scripts/catalog.ts';

// GitHub Pages serves the site from /<repo>/ unless a custom domain is used.
// CI sets BASE_PATH; local development uses the root.
const base = process.env.BASE_PATH ?? '/';

const THEME_COLOR = '#0B0D10';

/**
 * GitHub Pages has no SPA rewrites. Serving index.html as 404.html makes deep links
 * such as /plan load the app, and the router then shows the right screen
 * (design.md, decision 3).
 */
function spaFallback(): Plugin {
  let outDir = 'dist';
  return {
    name: 'hinay:spa-404-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      copyFileSync(join(outDir, 'index.html'), join(outDir, '404.html'));
    },
  };
}

/**
 * Content Security Policy for production builds (design.md, decision 10). GitHub Pages
 * cannot send headers, so the policy is a <meta> tag. Inline scripts are allowed only
 * by hash, computed here from the final HTML so the policy always matches.
 * Styles allow 'unsafe-inline' because Radix injects <style> elements (scroll lock,
 * select); no user-provided HTML is ever rendered, which limits that exposure.
 * Not applied in development, where Vite injects its own inline scripts.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'hinay:csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
          ([, body]) =>
            `'sha256-${createHash('sha256')
              .update(body ?? '')
              .digest('base64')}'`,
        );
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`.trim(),
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self'",
          "connect-src 'self'",
          "worker-src 'self'",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'none'",
        ].join('; ');
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    // Serves the Philippines content collection as the lazy `virtual:catalog` module.
    catalogPlugin('content/ph'),
    VitePWA({
      registerType: 'prompt',
      // The app registers the service worker itself, so it can show the update prompt.
      injectRegister: false,
      manifest: {
        id: base,
        name: 'Hinay',
        short_name: 'Hinay',
        description:
          'Your goals. Your lifestyle. Your pace. A free, offline-first fitness, nutrition and lifestyle planner.',
        lang: 'en',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: THEME_COLOR,
        theme_color: THEME_COLOR,
        categories: ['health', 'fitness', 'food', 'lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        globIgnores: ['404.html'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Safe with registerType 'prompt': a new worker only activates after the user
        // chooses "Update now", and claiming lets that reload happen on every page.
        clientsClaim: true,
        // No runtime caching of other origins: the app makes no third-party requests.
      },
    }),
    contentSecurityPolicy(),
    spaFallback(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // Read by scripts/check-bundle.ts to measure what a first visit downloads.
    manifest: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: [
      'src/**/*.test.{ts,tsx}',
      'tests/unit/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
      'content/schema/**/*.test.ts',
    ],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    restoreMocks: true,
  },
});
