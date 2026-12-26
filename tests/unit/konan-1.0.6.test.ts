import { describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../../src/services/audio';
import { makeResetQuestion, ParentGate } from '../../src/services/parent-gate';
import { ProgressStore, sanitizeProgress } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';

// Konan defects after v1.0.5 (2026-12-20/21).
describe('midnight split rounding (Konan 2026-12-21)', () => {
  it('one second ending at 00:00:00.500 counts once in total', () => {
    const store = new ProgressStore(new MemoryBackend());
    const now = new Date(2026, 11, 11, 0, 0, 0, 500);
    const timer = new PlayTimer(store, () => now);
    timer.recordSeconds(1);
    const total =
      store.playSeconds('2026-12-10') + store.playSeconds('2026-12-11');
    expect(total).toBe(1);
  });
});

describe('parent gate lock cap (Konan 2026-12-20)', () => {
  it('lock deadline a year out is capped to about a minute', () => {
    const out = sanitizeProgress({
      parentGate: {
        failedAttempts: 0,
        lockedUntilMs: Date.now() + 365 * 24 * 3600_000,
        resetFailedAttempts: 0,
        resetLockedUntilMs: Date.now() + 365 * 24 * 3600_000,
      },
    });
    expect(out.parentGate.lockedUntilMs).toBeLessThanOrEqual(Date.now() + 61_000);
    expect(out.parentGate.resetLockedUntilMs).toBeLessThanOrEqual(Date.now() + 61_000);
  });

  it('legitimate 30s remaining lock survives', () => {
    const until = Date.now() + 30_000;
    const out = sanitizeProgress({
      parentGate: {
        failedAttempts: 0,
        lockedUntilMs: until,
        resetFailedAttempts: 0,
        resetLockedUntilMs: 0,
      },
    });
    expect(out.parentGate.lockedUntilMs).toBe(until);
  });
});

describe('PIN recovery does not clear old PIN early (Konan 2026-12-20)', () => {
  it('correct reset answer alone keeps old PIN until new one is set', () => {
    const store = new ProgressStore(new MemoryBackend());
    const gate = new ParentGate(store);
    gate.setPin('2468');
    const q = makeResetQuestion(() => 0.5);
    expect(gate.checkReset(q, q.answer)).toBe(true);
    // Leaving/restarting here must not open setup to anyone.
    expect(gate.needsSetup()).toBe(false);
    expect(gate.verify('2468')).toBe(true);
    // But the authorized parent can now set the new PIN.
    expect(gate.setPin('1357')).toBe(true);
    expect(gate.verify('1357')).toBe(true);
  });

  it('setPin over an existing PIN without reset authorization is refused', () => {
    const store = new ProgressStore(new MemoryBackend());
    const gate = new ParentGate(store);
    gate.setPin('2468');
    gate.lock();
    expect(gate.setPin('1357')).toBe(false);
    expect(gate.verify('2468')).toBe(true);
  });
});

describe('playToEnd timeout stops the element (Konan 2026-12-21)', () => {
  it('timeout pauses the clip instead of leaving an orphan playing', async () => {
    vi.useFakeTimers();
    try {
      const el = {
        src: '',
        duration: 1,
        onended: null as (() => void) | null,
        play: () => Promise.resolve(),
        pause: vi.fn(),
        addEventListener: () => {},
      };
      const engine = new AudioEngine(() => el as unknown as HTMLAudioElement);
      const p = engine.playToEnd('audio/x.mp3');
      await vi.advanceTimersByTimeAsync(2000);
      await expect(p).resolves.toBe('ok');
      expect(el.pause).toHaveBeenCalled();
      expect(el.onended).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
