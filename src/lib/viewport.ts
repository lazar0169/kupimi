/**
 * iOS does not shrink 100dvh when the keyboard opens; it scrolls the layout viewport instead,
 * which pushes fixed headers off-screen. Sizing the app to the visual viewport keeps the
 * header and the bottom add bar visible above the keyboard.
 */
export function trackVisualViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    document.documentElement.style.setProperty('--app-height', `${vv.height}px`);
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}
