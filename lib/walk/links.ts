/** The place a click leads to, if it's a normal click on a link inside the page. */
export function linkedStop(event: MouseEvent): HTMLElement | null {
  const { button, ctrlKey, metaKey, shiftKey, altKey, defaultPrevented, target } = event;
  if (button || ctrlKey || metaKey || shiftKey || altKey || defaultPrevented) return null;
  const link = target instanceof Element ? target.closest('a[href^="#"]') : null;
  const id = link?.getAttribute("href")!.slice(1);
  return id ? (document.getElementById(id)?.closest<HTMLElement>(".stop") ?? null) : null;
}

/**
 * The browser goes there by itself, so the address, the back button and the keyboard work as always. But at once,
 * without scrolling through the whole town.
 */
export function goTo(stop: HTMLElement) {
  const { style } = document.documentElement;
  style.scrollBehavior = "auto";
  location.assign(`#${stop.id}`);
  setTimeout(() => (style.scrollBehavior = ""), 200);
}
