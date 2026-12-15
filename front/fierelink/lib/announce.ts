/** Id of the polite live region kept in the root layout, outside any list that may change. */
export const ANNOUNCER_ID = "announcer";

/**
 * Reads a message out to screen readers through the page's permanent live region: for
 * actions whose own button disappears with what it removed or settled.
 */
export function announce(message: string): void {
  const region = document.getElementById(ANNOUNCER_ID);
  if (!region) return;
  region.textContent = "";
  // Emptied first, then filled on the next tick, so the same message twice is read twice.
  window.setTimeout(() => {
    region.textContent = message;
  }, 100);
}
