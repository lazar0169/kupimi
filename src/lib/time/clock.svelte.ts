/** A shared "now" that ticks every minute so relative times re-render while a screen is open. */
class Clock {
  now = $state(new Date());

  constructor() {
    if (typeof window === 'undefined') return;
    const tick = () => (this.now = new Date());
    setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') tick();
    });
  }
}

export const clock = new Clock();
