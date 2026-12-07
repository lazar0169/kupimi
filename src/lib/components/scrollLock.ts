/**
 * Keeps a touch drag inside `scroller` instead of panning the page, for an overlay shown while
 * the iOS keyboard is open.
 *
 * With the keyboard open, iOS pans the whole page when a drag reaches a scroll edge or starts
 * outside a scroller; viewport.ts then snaps it back and the list visibly shakes. So the overlay
 * cancels every drag that would pan the page, and a drag in the list first closes the keyboard,
 * as iOS search does: the list then has the full screen to scroll in.
 */
const DRAG_SLOP_PX = 8;

export function lockScroll(overlay: HTMLElement, scroller: () => HTMLElement | undefined) {
  let originY = 0;
  let lastY = 0;
  let dragging = false;

  // When the keyboard closes the list may fit entirely, yet iOS keeps the old offset: the first
  // rows stay hidden above, and with nothing to scroll there is no way to drag them back.
  const settle = () => {
    const el = scroller();
    if (!el) return;
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    if (max === 0 || el.scrollTop > max) el.scrollTop = Math.min(el.scrollTop, max);
  };
  // The overlay resizes with the visual viewport; the list inside it may not be bound yet here.
  const resize = new ResizeObserver(settle);
  resize.observe(overlay);
  window.visualViewport?.addEventListener('resize', settle);

  const onStart = (e: TouchEvent) => {
    const t = e.touches[0];
    const el = scroller();
    if (!t || !el) return;
    settle();
    originY = lastY = t.clientY;
    dragging = false;
    // iOS hands a drag at a scroll edge to the page; one pixel off the edge keeps it in the list.
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0 && el.scrollTop <= 0) el.scrollTop = 1;
    else if (max > 0 && el.scrollTop >= max) el.scrollTop = max - 1;
  };

  const onMove = (e: TouchEvent) => {
    const t = e.touches[0];
    const el = scroller();
    if (!t) return;
    const inList = !!el && el.contains(e.target as Node) && el.scrollHeight > el.clientHeight;
    if (!inList) {
      // Nothing to scroll here: never let the page pan.
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (!dragging && Math.abs(t.clientY - originY) > DRAG_SLOP_PX) {
      dragging = true;
      const active = document.activeElement;
      if (active instanceof HTMLElement && overlay.contains(active)) active.blur();
    }
    // Past an edge the drag would chain to the page.
    const max = el.scrollHeight - el.clientHeight;
    const down = t.clientY > lastY;
    if (e.cancelable && ((down && el.scrollTop <= 0) || (!down && el.scrollTop >= max))) e.preventDefault();
    lastY = t.clientY;
  };

  overlay.addEventListener('touchstart', onStart, { passive: true });
  // Not passive: it must be able to cancel the page pan.
  overlay.addEventListener('touchmove', onMove, { passive: false });
  return () => {
    resize.disconnect();
    window.visualViewport?.removeEventListener('resize', settle);
    overlay.removeEventListener('touchstart', onStart);
    overlay.removeEventListener('touchmove', onMove);
  };
}
