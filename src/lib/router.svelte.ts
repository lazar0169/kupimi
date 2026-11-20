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
    window.addEventListener('hashchange', () => (this.route = parse(location.hash)));
  }

  go(r: Route) {
    location.hash = toHash(r);
  }

  back() {
    this.go({ name: 'lists' });
  }
}

export const router = new Router();
