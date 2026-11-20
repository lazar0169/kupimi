const RECOVERY_INTERVAL_MS = 10_000;

/**
 * Online means: the browser reports a network AND the last request / realtime status
 * did not indicate the server is unreachable. While offline, every write control is disabled.
 */
class Connection {
  browserOnline = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
  reachable = $state(true);
  online = $derived(this.browserOnline && this.reachable);

  private recover: (() => Promise<unknown>) | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;

  /** `recover` is called on reconnect, on app resume and periodically while unreachable. */
  start(recover: () => Promise<unknown>) {
    this.recover = recover;
    if (typeof window === 'undefined') return;
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  stop() {
    this.recover = null;
    this.stopRetrying();
    this.reachable = true;
    if (typeof window === 'undefined') return;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  markReachable() {
    this.reachable = true;
    this.stopRetrying();
  }

  markUnreachable() {
    this.reachable = false;
    if (this.timer || !this.recover) return;
    this.timer = setInterval(() => void this.recover?.(), RECOVERY_INTERVAL_MS);
  }

  private stopRetrying() {
    clearInterval(this.timer);
    this.timer = undefined;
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
