import type { AppError } from './errors';

/** Retry delays while unreachable; the last one repeats. */
const RECOVERY_DELAYS_MS = [2_000, 5_000, 10_000];
/** Weak signal often produces one slow request; only repeated timeouts mean we are offline. */
const TIMEOUTS_BEFORE_OFFLINE = 2;

/**
 * Online means: the browser reports a network AND the server is reachable. A network error or a
 * realtime drop makes us unreachable at once; timeouts only after two in a row. While offline,
 * every write control is disabled and recovery is retried with backoff.
 */
class Connection {
  browserOnline = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
  reachable = $state(true);
  online = $derived(this.browserOnline && this.reachable);

  private recover: (() => Promise<unknown>) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  private consecutiveTimeouts = 0;

  /** `recover` is called on reconnect, on app resume and with backoff while unreachable. */
  start(recover: () => Promise<unknown>) {
    this.recover = recover;
    if (typeof window === 'undefined') return;
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  stop() {
    this.recover = null;
    this.markReachable();
    if (typeof window === 'undefined') return;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  markReachable() {
    this.reachable = true;
    this.consecutiveTimeouts = 0;
    this.attempt = 0;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  markUnreachable() {
    this.reachable = false;
    this.scheduleRecovery();
  }

  /** Classifies a failed request. Non-connectivity errors (e.g. a rejected code) say nothing. */
  reportFailure(e: AppError) {
    if (e.code === 'offline' || e.code === 'network') this.markUnreachable();
    else if (e.code === 'timeout' && ++this.consecutiveTimeouts >= TIMEOUTS_BEFORE_OFFLINE) {
      this.markUnreachable();
    }
  }

  private scheduleRecovery() {
    if (this.timer || !this.recover) return;
    const delay = RECOVERY_DELAYS_MS[Math.min(this.attempt, RECOVERY_DELAYS_MS.length - 1)]!;
    this.attempt++;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.recover?.().finally(() => {
        if (!this.reachable) this.scheduleRecovery();
      });
    }, delay);
  }

  private onOnline = () => {
    this.browserOnline = true;
    void this.recover?.();
  };

  private onOffline = () => {
    this.browserOnline = false;
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') void this.recover?.();
  };
}

export const connection = new Connection();
