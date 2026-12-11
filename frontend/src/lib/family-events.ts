/** Lets independently mounted family UI (sidebar, feed, overview) refresh after a mutation. */
export function notifyFamiliesChanged() {
  window.dispatchEvent(new Event('families:changed'));
}
