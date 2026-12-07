/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Production is served from the domain root. Until the custom domain is set up, GitHub Pages
// serves the project at /kupimi/; deploy.yml passes that prefix from actions/configure-pages.
const base = `${(process.env.BASE_PATH ?? '').replace(/\/+$/, '')}/`;

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

// Identifies this build: the commit in CI, a timestamp locally. Shown in Settings, and published as
// version.json so a running app can tell it is out of date (src/lib/update.ts).
const build = process.env.GITHUB_SHA?.slice(0, 7) ?? `dev-${Date.now()}`;

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(`${version} (${build})`),
    __BUILD_ID__: JSON.stringify(build),
  },
  plugins: [
    tailwindcss(),
    svelte(),
    {
      name: 'kupimi-version-json',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Kupimi',
        short_name: 'Kupimi',
        description: 'Zajednička lista za kupovinu',
        lang: 'sr-Latn',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f6f4',
        theme_color: '#f6f6f4',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: `${base}index.html`,
        // A new worker must take over at once: a home-screen app on iOS is suspended, never closed,
        // so a waiting worker would wait forever. registerType 'autoUpdate' alone did not set these.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  resolve: {
    alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) },
    // Runes in .svelte.ts modules need the client build of Svelte under Vitest.
    ...(process.env.VITEST ? { conditions: ['browser'] } : {}),
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
