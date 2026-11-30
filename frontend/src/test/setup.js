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

function stubAnimate() {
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
}

// happy-dom implements WAAPI, and framer-motion's canceled animations reject
// with AbortError unhandled rejections on unmount. Replace element.animate
// with a finished no-op so animated components mount and unmount silently.
// defineProperty so the patch survives a non-writable built-in descriptor.
if (typeof Element !== "undefined" && Element.prototype) {
  Object.defineProperty(Element.prototype, "animate", {
    value: stubAnimate,
    writable: true,
    configurable: true,
  });
}

// Belt and suspenders: framer-motion's transform engine bypasses
// element.animate() entirely (motion-dom constructs `new Animation(new
// KeyframeEffect(...))` directly as a WebKit workaround), so a real
// happy-dom Animation can still exist. Make cancel() a pure no-op so its
// finished promise never rejects with an AbortError. playState is
// getter-only in happy-dom, so it must not be assigned here.
if (typeof window.Animation !== "undefined" && window.Animation.prototype) {
  Object.defineProperty(window.Animation.prototype, "cancel", {
    value: function cancel() {},
    writable: true,
    configurable: true,
  });
}
