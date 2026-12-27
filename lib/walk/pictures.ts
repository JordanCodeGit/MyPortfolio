/** Opens a picture in full size: from its link in the text, or from the billboard, which only presses that link. */
export function openPictures(signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#full")!;

  const open = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-full]") : null;
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const [width, height] = link.dataset.full!.split(" ").map(Number);
    const picture = new Image(width, height);
    picture.src = link.getAttribute("href")!;
    picture.alt = link.querySelector("img")!.alt;
    dialog.querySelector("img")?.remove();
    dialog.append(picture);
    dialog.showModal();
  };

  /** The page behind it stays where it is, but two fingers may still enlarge the picture. */
  const hold = (event: WheelEvent | TouchEvent) => {
    const enlarged = (visualViewport?.scale ?? 1) > 1.01;
    const zooming = "touches" in event ? event.touches.length > 1 : event.ctrlKey;
    if (!enlarged && !zooming) event.preventDefault();
  };

  document.addEventListener("click", open, { signal });
  dialog.addEventListener("wheel", hold, { passive: false, signal });
  dialog.addEventListener("touchmove", hold, { passive: false, signal });
  dialog.querySelector("button")!.addEventListener("click", () => dialog.close(), { signal });
  // A click on the picture itself does nothing, one beside it closes it.
  dialog.addEventListener("click", ({ target }) => target === dialog && dialog.close(), { signal });
  signal.addEventListener("abort", () => dialog.close());
}
