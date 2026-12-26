// Audio engine (spec §9): HTMLAudioElement, preload current screen only.
// A missing file degrades to 'missing' — the UI shows «الصوت غير متوفر»
// and the app never crashes. No music, no network: all paths are local.
export type PlayResult = 'ok' | 'missing' | 'error';

export type AudioElementFactory = (src: string) => HTMLAudioElement;

function defaultFactory(src: string): HTMLAudioElement {
  const el = new Audio(src);
  el.preload = 'auto';
  return el;
}

export type PlayToEndResult = PlayResult | 'stopped';

export class AudioEngine {
  private current: HTMLAudioElement | null = null;
  private readonly missing = new Set<string>();
  /** Resolver of an in-flight playToEnd() wait, settled by stop(). */
  private pendingWait: ((result: PlayToEndResult) => void) | null = null;
  /** Called when the current audio finishes playing (surah player). */
  onEnded: (() => void) | null = null;

  constructor(private readonly factory: AudioElementFactory = defaultFactory) {}

  async play(path: string): Promise<PlayResult> {
    this.stop();
    const el = this.factory(path);
    el.src = path;
    el.onended = () => this.onEnded?.();
    this.current = el;
    const missing = new Promise<PlayResult>((resolve) => {
      el.addEventListener('error', () => {
        this.missing.add(path);
        resolve('missing');
      });
    });
    try {
      const played = el.play();
      const result = await Promise.race([
        played.then((): PlayResult => 'ok'),
        missing,
      ]);
      return result;
    } catch {
      return this.missing.has(path) ? 'missing' : 'error';
    }
  }

  /**
   * Play a clip and resolve only when it FINISHES (the 'ended' event, or a
   * timeout of the clip's own duration + margin if 'ended' never fires) —
   * unlike play(), which resolves as soon as playback starts. Sequential
   * callers («عدّ معي») must use this, otherwise each next play() stops the
   * previous clip immediately and only the last one is heard.
   * stop() — directly, via navigation, or via any other play()/playToEnd()
   * call — settles the wait at once with 'stopped' so the caller can
   * abandon its sequence instead of continuing over a new screen/clip.
   */
  async playToEnd(path: string): Promise<PlayToEndResult> {
    this.stop();
    const el = this.factory(path);
    el.src = path;
    this.current = el;
    return new Promise<PlayToEndResult>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = (result: PlayToEndResult): void => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (this.pendingWait === finish) this.pendingWait = null;
        if (this.current === el && result !== 'stopped') this.current = null;
        resolve(result);
      };
      this.pendingWait = finish;
      const armTimeout = (): void => {
        if (timer !== null) clearTimeout(timer);
        const duration = el.duration;
        const ms =
          typeof duration === 'number' && Number.isFinite(duration) && duration > 0
            ? duration * 1000 + 750
            : 20000;
        timer = setTimeout(() => {
          // انتهاء المهلة يوقف العنصر صراحة (كونان 2026-12-21):
          // وإلا بقي يُسمَع يتيماً لا يوقفه stop() ولا المقطع التالي
          // وأطلق onEnded في غير وقته عند انتهائه لاحقاً.
          try {
            el.pause();
          } catch {
            // تجاهل.
          }
          el.onended = null;
          finish('ok');
        }, ms);
      };
      el.onended = () => {
        this.onEnded?.();
        finish('ok');
      };
      el.addEventListener('loadedmetadata', armTimeout);
      el.addEventListener('error', () => {
        this.missing.add(path);
        finish('missing');
      });
      armTimeout();
      try {
        el.play().catch(() => {
          finish(this.missing.has(path) ? 'missing' : 'error');
        });
      } catch {
        finish(this.missing.has(path) ? 'missing' : 'error');
      }
    });
  }

  preload(path: string): void {
    try {
      const el = this.factory(path);
      el.src = path;
      el.preload = 'auto';
      el.addEventListener('error', () => this.missing.add(path));
    } catch {
      // Preload is best-effort; a failure here must never break the screen.
    }
  }

  stop(): void {
    // Settle any playToEnd() wait first: the sequence awaiting it must
    // learn it was interrupted, not hang until its timeout.
    const wait = this.pendingWait;
    this.pendingWait = null;
    wait?.('stopped');
    if (this.current) {
      try {
        this.current.pause();
      } catch {
        // ignore
      }
      this.current = null;
    }
  }

  isMissing(path: string): boolean {
    return this.missing.has(path);
  }
}

// Procedural UI sounds via WebAudio — tiny tones, no music files, no music ever.
export class SoundFX {
  private ctx: AudioContext | null = null;

  private context(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, startAt: number, duration: number): void {
    const ctx = this.context();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + startAt;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    } catch {
      // UI sounds are cosmetic; never break the app.
    }
  }

  /** Gentle tap click. */
  click(): void {
    this.tone(660, 0, 0.08);
  }

  /** Soft success chime (two notes, not music). */
  success(): void {
    this.tone(523.25, 0, 0.18);
    this.tone(783.99, 0.12, 0.28);
  }
}
