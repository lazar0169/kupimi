/**
 * Keeps a home-screen install up to date.
 *
 * iOS resumes a home-screen PWA instead of reloading it and checks for a new service worker
 * unreliably, so the app checks itself: on start and on every resume it fetches version.json past
 * every cache. When the build differs, it installs the new service worker (which skips waiting) and
 * reloads; the reload then comes from the new precache.
 */
const ACTIVATE_TIMEOUT_MS = 10_000;
const RELOADED_FOR = 'kupimi-reloaded-for-build';

export function keepUpdated(registration: ServiceWorkerRegistration) {
  let checking = false;

  const check = async () => {
    if (checking || !navigator.onLine) return;
    checking = true;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const { build } = (await res.json()) as { build?: string };
      if (!build || build === __BUILD_ID__) return;
      // One reload per new build: if the new worker failed to take over, the reloaded page would
      // still be old and reload again on start, forever.
      if (sessionStorage.getItem(RELOADED_FOR) === build) return;
      await registration.update();
      await activated(registration);
      sessionStorage.setItem(RELOADED_FOR, build);
      location.reload();
    } catch {
      // Offline or a bad response: try again on the next resume.
    } finally {
      checking = false;
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check();
  });
  void check();
}

/** Resolves once no new service worker is installing or waiting, or after a timeout. */
function activated(registration: ServiceWorkerRegistration): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ACTIVATE_TIMEOUT_MS);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const worker = registration.installing ?? registration.waiting;
    if (!worker) return done();
    // A worker built without skipWaiting would wait until every window closes; tell it not to.
    worker.postMessage({ type: 'SKIP_WAITING' });
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') worker.postMessage({ type: 'SKIP_WAITING' });
      if (worker.state === 'activated' || worker.state === 'redundant') done();
    });
  });
}
