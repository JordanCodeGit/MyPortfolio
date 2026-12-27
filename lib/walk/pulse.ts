/** With fewer pictures a second than this, walking doesn't look like walking. */
const ENOUGH = 20;
/** It has to be that slow for so many milliseconds. */
const PATIENCE = 2000;
/** After so many milliseconds it may try again. Every time it was too slow, it waits twice as long. */
const PAUSE = 20_000;
/** When a picture takes longer than this, the visitor was away or the tab was in the background. */
const AWAY = 900;

/** Notices when a device can't keep up with the town. */
export class Pulse {
  /** 1: it's too slow with the wind. 2: also without it, so nobody should walk. */
  tired = 0;
  private time = 0;
  private pictures = 0;
  private times = 0;
  private again = 0;

  /** While he walks, for every picture: how many milliseconds after the last one it came. */
  beat(ms: number, now: number) {
    this.time += ms;
    this.pictures++;
    if (ms <= AWAY && this.time < PATIENCE) return;
    const slow = ms <= AWAY && (this.pictures * 1000) / this.time < ENOUGH;
    this.time = this.pictures = 0;
    if (!slow || this.tired === 2) return;
    this.tired++;
    this.again = now + PAUSE * 2 ** this.times++;
  }

  /** Perhaps it was only busy with something else for a moment. */
  recover(now: number) {
    if (this.tired === 0 || now < this.again) return;
    this.tired--;
    this.again = now + PAUSE;
  }
}
