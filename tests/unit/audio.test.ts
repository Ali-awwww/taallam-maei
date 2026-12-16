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

  it('playToEnd resolves only when the clip ends, not when it starts', async () => {
    const el = makeMockEl(() => Promise.resolve()) as MockEl & { onended: (() => void) | null };
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    let resolved: string | null = null;
    const p = engine.playToEnd('audio/numbers/1-name.mp3').then((r) => {
      resolved = r;
      return r;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(resolved).toBeNull();
    el.onended?.();
    await expect(p).resolves.toBe('ok');
  });

  it('a sequence awaiting playToEnd never starts clip 2 before clip 1 ends', async () => {
    const els: Array<MockEl & { onended: (() => void) | null }> = [];
    const engine = new AudioEngine((src) => {
      const el = makeMockEl(() => Promise.resolve()) as MockEl & {
        onended: (() => void) | null;
      };
      el.src = src;
      els.push(el);
      return el as unknown as HTMLAudioElement;
    });
    const heard: string[] = [];
    const sequence = (async () => {
      for (const path of ['audio/numbers/1-name.mp3', 'audio/numbers/2-name.mp3']) {
        const result = await engine.playToEnd(path);
        if (result === 'stopped') return;
        heard.push(path);
      }
    })();
    await Promise.resolve();
    await Promise.resolve();
    // Only the first clip exists so far: the second has not started.
    expect(els).toHaveLength(1);
    expect(heard).toEqual([]);
    els[0].onended?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(els).toHaveLength(2);
    expect(heard).toEqual(['audio/numbers/1-name.mp3']);
    els[1].onended?.();
    await sequence;
    expect(heard).toEqual(['audio/numbers/1-name.mp3', 'audio/numbers/2-name.mp3']);
  });

  it('stop() settles a playToEnd wait as "stopped" at once', async () => {
    const el = makeMockEl(() => Promise.resolve());
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    const p = engine.playToEnd('audio/numbers/1-name.mp3');
    engine.stop();
    await expect(p).resolves.toBe('stopped');
    expect(el.pause).toHaveBeenCalled();
  });

  it('another play() interrupts a playToEnd wait as "stopped"', async () => {
    const els: MockEl[] = [];
    const engine = new AudioEngine(() => {
      const el = makeMockEl(() => Promise.resolve());
      els.push(el);
      return el as unknown as HTMLAudioElement;
    });
    const p = engine.playToEnd('audio/numbers/1-name.mp3');
    await engine.play('audio/numbers/3-name.mp3');
    await expect(p).resolves.toBe('stopped');
  });

  it('playToEnd on a missing file resolves "missing"', async () => {
    const el = makeMockEl(() => Promise.reject(new Error('load failed')));
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    const p = engine.playToEnd('audio/numbers/1-name.mp3');
    el.trigger('error');
    await expect(p).resolves.toBe('missing');
    expect(engine.isMissing('audio/numbers/1-name.mp3')).toBe(true);
  });

  it('preload does not throw when the file is missing', () => {
    const el = makeMockEl(() => Promise.resolve());
    const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
    expect(() => engine.preload('audio/letters/alif-letter.mp3')).not.toThrow();
  });
});
