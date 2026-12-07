import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { store } from '$lib/data';
import { keepUpdated } from '$lib/update';
import { updateNotice } from '$lib/updateNotice.svelte';
import { trackVisualViewport } from '$lib/viewport';

// Konsta's dark styles key off a .dark class; follow the system setting live.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const syncDark = () => document.documentElement.classList.toggle('dark', darkQuery.matches);
darkQuery.addEventListener('change', syncDark);
syncDark();

trackVisualViewport();
if (import.meta.env.PROD) updateNotice.check();
void store.boot();
mount(App, { target: document.getElementById('app')! });

// Fade out the launch screen from index.html once the first frame of the app is painted.
const splash = document.getElementById('splash');
if (splash) {
  requestAnimationFrame(() => {
    splash.style.opacity = '0';
    splash.addEventListener('transitionend', () => splash.remove(), { once: true });
    setTimeout(() => splash.remove(), 600);
  });
}

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) =>
    registerSW({
      immediate: true,
      // iOS does not reliably check for a new version of a home-screen PWA; see update.ts.
      onRegisteredSW(_url, registration) {
        if (registration) keepUpdated(registration);
      },
    }),
  );
}
