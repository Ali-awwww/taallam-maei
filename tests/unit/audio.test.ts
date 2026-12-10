import { describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../../src/services/audio';

type MockEl = {
  src: string;
  play: () => Promise<void>;
  pause: () => void;
  addEventListener: (type: string, cb: () => void) => void;
  listeners: Record<string, Array<() => void>>;
  trigger: (type: string) => void;
};

function makeMockEl(playImpl: () => Promise<void>): MockEl {
  const listeners: Record<string, Array<() => void>> = {};
  const el: MockEl = {
    src: '',
    play: playImpl,
    pause: vi.fn(),
    addEventListener(type: string, cb: () => void) {
      (listeners[type] ??= []).push(cb);
    },
    listeners,
    trigger(type: string) {
      for (const cb of listeners[type] ?? []) cb();
    },
  };
  return el;
}

describe('AudioEngine', () => {
  it('plays an existing file and reports ok', async () => {
    const el = makeMockEl(() => Promise.resolve());
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    await expect(engine.play('audio/surahs/112001.mp3')).resolves.toBe('ok');
    expect(el.src).toContain('112001.mp3');
  });

  it('a missing file degrades to "missing" and never throws (spec §9)', async () => {
    const el = makeMockEl(() => Promise.reject(new Error('load failed')));
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    const p = engine.play('audio/letters/alif-letter.mp3');
    el.trigger('error');
    await expect(p).resolves.toBe('missing');
    expect(engine.isMissing('audio/letters/alif-letter.mp3')).toBe(true);
  });

  it('a playback error that is not a missing file reports "error"', async () => {
    const el = makeMockEl(() => Promise.reject(new DOMException('interrupted', 'AbortError')));
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    await expect(engine.play('audio/surahs/112001.mp3')).resolves.toBe('error');
    expect(engine.isMissing('audio/surahs/112001.mp3')).toBe(false);
  });

  it('stop() pauses the current element', async () => {
    const el = makeMockEl(() => Promise.resolve());
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    await engine.play('audio/surahs/112001.mp3');
    engine.stop();
    expect(el.pause).toHaveBeenCalled();
  });

  it('preload does not throw when the file is missing', () => {
    const el = makeMockEl(() => Promise.resolve());
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    expect(() => engine.preload('audio/letters/alif-letter.mp3')).not.toThrow();
  });
});
