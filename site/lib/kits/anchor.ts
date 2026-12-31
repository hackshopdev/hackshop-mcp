/**
 * Keep a kit section in place if a width change reflows the content above it.
 * Leave native navigation, history restoration and manual scrolling alone.
 */
export function keepKitAnchorVisible() {
  let width = window.innerWidth;
  let pinned = "";
  function target() {
    const hash = window.location.hash;
    return /^#kit-[a-z-]+$/.test(hash) ? document.getElementById(hash.slice(1)) : null;
  }
  function remember() {
    // Some browsers emit a scroll for reflow before the corresponding resize.
    if (window.innerWidth !== width) return;
    const node = target();
    pinned = "";
    if (!node) return;
    const offset = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
      + (parseFloat(getComputedStyle(node).scrollMarginTop) || 0);
    if (Math.abs(node.getBoundingClientRect().top - offset) <= 3) pinned = window.location.hash;
  }
  function resize() {
    if (width === window.innerWidth) return;
    width = window.innerWidth;
    if (pinned && pinned === window.location.hash && !document.activeElement?.matches("input, select, textarea, [contenteditable]")) {
      target()?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    remember();
  }
  remember();
  window.addEventListener("scroll", remember, { passive: true });
  window.addEventListener("hashchange", remember);
  window.addEventListener("resize", resize);
  return () => {
    window.removeEventListener("scroll", remember);
    window.removeEventListener("hashchange", remember);
    window.removeEventListener("resize", resize);
  };
}
