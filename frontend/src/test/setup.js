/**
 * Vitest setup: force prefers-reduced-motion so framer-motion and the app's
 * own reduced-motion branches render final states instantly in happy-dom.
 * This also prevents WAAPI "animation canceled" abort noise on unmount.
 */
const reducedQuery = "(prefers-reduced-motion: reduce)";

window.matchMedia = (query) => ({
  matches: query === reducedQuery,
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {
    return false;
  },
});

// happy-dom implements WAAPI, and framer-motion's canceled animations reject
// with AbortError unhandled rejections on unmount. Replace element.animate
// with a finished no-op so animated components mount and unmount silently.
Element.prototype.animate = function stubAnimate() {
  return {
    finished: Promise.resolve(),
    cancel() {},
    stop() {},
    persist() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
    currentTime: 0,
    startTime: null,
    playbackRate: 1,
    playState: "finished",
    effect: null,
    onfinish: null,
    oncancel: null,
  };
};
