/**
 * iOS does not shrink 100dvh when the keyboard opens; it scrolls the layout viewport instead,
 * which pushes fixed headers off-screen. Sizing the app to the visual viewport keeps the
 * header and the bottom add bar visible above the keyboard.
 */
/** A visual viewport this much shorter than the window means the on-screen keyboard is open. */
const KEYBOARD_MIN_HEIGHT = 120;

export function trackVisualViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    const root = document.documentElement;
    root.style.setProperty('--app-height', `${vv.height}px`);
    // The keyboard covers the home-indicator area, so the bottom safe-area inset must not apply.
    root.toggleAttribute('data-keyboard', window.innerHeight - vv.height > KEYBOARD_MIN_HEIGHT);
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}
