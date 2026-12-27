import { world, type Companion } from "./world.ts";

type Clips = Record<"song" | Companion, AudioBuffer>;

/** How quickly the music comes and goes, in seconds. */
const COMES = 0.6;
const GOES = 0.08;

async function loadClips(context: AudioContext): Promise<Clips> {
  const load = async (name: keyof Clips) => {
    const answer = await fetch(`/sound/${name}.mp3?v=${world.version}`);
    if (!answer.ok) throw new Error(`${name}.mp3: ${answer.status}`);
    return context.decodeAudioData(await answer.arrayBuffer());
  };
  const [song, owy, fluffy, panda] = await Promise.all([load("song"), load("owy"), load("fluffy"), load("panda")]);
  return { song, owy, fluffy, panda };
}

/** Music and animal sounds. They're off at every visit, and nothing is loaded before someone switches them on. */
export class Sound {
  on = false;
  private context?: AudioContext;
  private music?: GainNode;
  private loading?: Promise<Clips>;
  private clips?: Clips;
  private readonly changed: () => void;

  constructor(changed: () => void, signal: AbortSignal) {
    this.changed = changed;
    document.addEventListener("visibilitychange", this.pause, { signal });
    signal.addEventListener("abort", () => {
      this.on = false;
      void this.context?.close();
    });
  }

  /** Has to be called by a click, because browsers don't allow sound otherwise. */
  async turn(on: boolean) {
    this.on = on;
    this.changed();
    if (!on) return this.stop();
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
      this.loading ??= loadClips(this.context);
      this.clips = await this.loading;
      if (this.on) this.play(this.context, this.clips.song);
    } catch {
      // The connection is gone, for example. The button goes back to off, and another click tries again.
      this.loading = undefined;
      this.on = false;
      this.changed();
    }
  }

  private play(context: AudioContext, song: AudioBuffer) {
    if (!this.music) {
      const { start, length } = world.song;
      const source = new AudioBufferSourceNode(context, { buffer: song, loop: true, loopStart: start, loopEnd: start + length });
      this.music = new GainNode(context, { gain: 0 });
      source.connect(this.music).connect(context.destination);
      source.start(0, start);
    }
    this.fade(1, COMES);
  }

  private stop() {
    this.fade(0, GOES);
    setTimeout(() => {
      if (!this.on && this.context?.state === "running") void this.context.suspend();
    }, 500);
  }

  private fade(volume: number, seconds: number) {
    if (!this.context || !this.music) return;
    const { gain } = this.music;
    gain.cancelScheduledValues(this.context.currentTime);
    gain.setTargetAtTime(volume, this.context.currentTime, seconds);
  }

  /** Nobody wants music from a tab they can't see. */
  private pause = () => {
    if (!this.on || !this.context) return;
    void (document.hidden ? this.context.suspend() : this.context.resume());
  };

  cry(who: Companion) {
    if (!this.on || !this.context || !this.clips) return;
    const source = this.context.createBufferSource();
    source.buffer = this.clips[who];
    source.connect(this.context.destination);
    source.start();
  }
}
