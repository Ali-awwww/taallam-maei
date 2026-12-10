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

export class AudioEngine {
  private current: HTMLAudioElement | null = null;
  private readonly missing = new Set<string>();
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
