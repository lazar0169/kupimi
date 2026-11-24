import { flushSync } from 'svelte';

export type Route = { name: 'lists' } | { name: 'list'; id: string } | { name: 'settings' };

function parse(hash: string): Route {
  const [, page, id] = hash.replace(/^#/, '').split('/');
  if (page === 'list' && id) return { name: 'list', id: decodeURIComponent(id) };
  if (page === 'settings') return { name: 'settings' };
  return { name: 'lists' };
}

function toHash(r: Route): string {
  if (r.name === 'list') return `#/list/${encodeURIComponent(r.id)}`;
  if (r.name === 'settings') return '#/settings';
  return '#/';
}

/** Minimal hash router; hash routing works on any static host without rewrite rules. */
class Router {
  route = $state<Route>(typeof location === 'undefined' ? { name: 'lists' } : parse(location.hash));

  constructor() {
    if (typeof window === 'undefined') return;
    const sync = () => (this.route = parse(location.hash));
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
  }

  /** Navigates with an iOS-like slide; the overview is "back", everything else "forward". */
  go(r: Route) {
    const hash = toHash(r);
    if (hash === (location.hash || '#/')) return;
    // The transition snapshots the new screen when the callback returns, so the DOM must be
    // updated synchronously inside it.
    const apply = () => {
      history.pushState(null, '', hash);
      this.route = r;
      flushSync();
    };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce) return apply();
    document.documentElement.dataset.nav = r.name === 'lists' ? 'back' : 'forward';
    document.startViewTransition(apply);
  }

  back() {
    this.go({ name: 'lists' });
  }
}

export const router = new Router();
