/** Waits for a quiet moment, so work that isn't needed yet doesn't make anything stutter. */
export const idle = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => done(), { timeout: 400 });
    else setTimeout(done, 30);
  });
