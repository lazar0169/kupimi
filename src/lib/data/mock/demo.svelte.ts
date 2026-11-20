export type DemoNetwork = 'normal' | 'slow' | 'hang' | 'fail';

const KEY = 'kupimi-demo';

function load(): { network: DemoNetwork; offline: boolean } {
  try {
    return { network: 'normal', offline: false, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { network: 'normal', offline: false };
  }
}

/**
 * Phase 1 review controls for simulating network conditions. Lives only in the mock.
 * Kept in sessionStorage so "offline + reload" shows the cached-data state.
 */
class Demo {
  network = $state<DemoNetwork>('normal');
  offline = $state(false);

  constructor() {
    if (typeof sessionStorage === 'undefined') return;
    Object.assign(this, load());
    $effect.root(() => {
      $effect(() => {
        sessionStorage.setItem(KEY, JSON.stringify({ network: this.network, offline: this.offline }));
      });
    });
  }
}

export const demo = new Demo();
