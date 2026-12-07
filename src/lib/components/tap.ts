/**
 * A tap handler that works while an input has focus on iOS.
 *
 * iOS moves focus away from the input when a touch ends, before the click: the keyboard closes and
 * the layout jumps, so the click can land on nothing. The tap is handled on touchend instead, with
 * its default (focus change, click) cancelled; a drag that scrolls is not a tap. Mouse clicks keep
 * working through `onclick`, and `onpointerdown` keeps a mouse click from blurring the input.
 */
const TAP_SLOP_PX = 10;

export function tap(run: () => void) {
  let start: { x: number; y: number } | null = null;
  return {
    // Mouse only: on iOS a cancelled touch pointerdown can also block scrolling from that element.
    onpointerdown: (e: PointerEvent) => {
      if (e.pointerType === 'mouse') e.preventDefault();
    },
    ontouchstart: (e: TouchEvent) => {
      const t = e.touches[0];
      start = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    ontouchend: (e: TouchEvent) => {
      const t = e.changedTouches[0];
      const s = start;
      start = null;
      if (!t || !s || Math.hypot(t.clientX - s.x, t.clientY - s.y) > TAP_SLOP_PX) return;
      e.preventDefault();
      run();
    },
    onclick: run,
  };
}
