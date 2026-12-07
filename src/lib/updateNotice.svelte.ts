/**
 * "Aplikacija je ažurirana": updates install silently (update.ts), so the first start of a new
 * build says so. The last started build is remembered; any path that brings a new one (the
 * version check, the service worker, a manual reload) counts.
 */
const LAST_BUILD = 'kupimi-last-build';
const SHOW_MS = 4000;

class UpdateNotice {
  shown = $state(false);

  check() {
    let last: string | null;
    try {
      last = localStorage.getItem(LAST_BUILD);
      localStorage.setItem(LAST_BUILD, __BUILD_ID__);
    } catch {
      return; // Storage unavailable (private mode): no notice rather than one on every start.
    }
    if (!last || last === __BUILD_ID__) return;
    this.shown = true;
    setTimeout(() => (this.shown = false), SHOW_MS);
  }

  dismiss() {
    this.shown = false;
  }
}

export const updateNotice = new UpdateNotice();
