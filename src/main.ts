import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { store } from '$lib/data';
import { trackVisualViewport } from '$lib/viewport';

trackVisualViewport();
void store.boot();
mount(App, { target: document.getElementById('app')! });

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
