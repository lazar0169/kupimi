import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { store } from '$lib/data';
import { trackVisualViewport } from '$lib/viewport';

// Konsta's dark styles key off a .dark class; follow the system setting live.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const syncDark = () => document.documentElement.classList.toggle('dark', darkQuery.matches);
darkQuery.addEventListener('change', syncDark);
syncDark();

trackVisualViewport();
void store.boot();
mount(App, { target: document.getElementById('app')! });

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) =>
    registerSW({
      immediate: true,
      // iOS keeps a home-screen PWA suspended instead of reloading it, so the browser never
      // checks for a new service worker on its own. Check on every resume; autoUpdate then
      // activates the new version and reloads the page.
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine) {
            registration.update().catch(() => {});
          }
        });
      },
    }),
  );
}
