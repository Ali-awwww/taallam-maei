// Konan defect regressions merged into v1.0.4 (2026-12-17, round 2):
//  - parents PIN pad must not accept 5–6 digits (PIN is exactly 4);
//  - tapping an already-counted picture after completing a number must
//    not replay the success chime / completion message every time;
//  - leaving the parents section back to the PIN gate must re-lock the
//    session (startsWith('#/parents') also matched '#/parents-gate');
//  - «عدّ معي» alone must not earn the number star (SPEC-1.0.0 S3:
//    the star is for the child tapping every item); after the demo,
//    tapping every item earns it.
import { describe, expect, it, vi } from 'vitest';
import { boot } from '../../src/main';
import type { AppContext } from '../../src/components/ui';
import type { Router } from '../../src/router';
import type { AudioEngine } from '../../src/services/audio';
import { ParentGate } from '../../src/services/parent-gate';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';
import { bindNumbers, renderNumbers } from '../../src/screens/numbers';
import { bindParentsGate, renderParentsGate } from '../../src/screens/parents-gate';

class StubAudio {
  played: string[] = [];
  playedToEnd: string[] = [];
  onEnded: (() => void) | null = null;
  private pendingEnd: ((r: 'ok' | 'stopped') => void) | null = null;
  async play(path: string): Promise<'ok'> {
    this.played.push(path);
    return 'ok';
  }
  playToEnd(path: string): Promise<'ok' | 'stopped'> {
    this.playedToEnd.push(path);
    return new Promise((resolve) => {
      this.pendingEnd = resolve;
    });
  }
  endClip(): void {
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.('ok');
  }
  stop(): void {
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.('stopped');
  }
  isMissing(): boolean {
    return false;
  }
}

function makeCtx() {
  const store = new ProgressStore(new MemoryBackend());
  const audio = new StubAudio();
  const navigated: string[] = [];
  const sfx = {
    clicks: 0,
    successes: 0,
    click() {
      this.clicks++;
    },
    success() {
      this.successes++;
    },
  };
  const ctx = {
    store,
    audio: audio as unknown as AudioEngine,
    sfx,
    timer: new PlayTimer(store),
    gate: new ParentGate(store),
    router: {
      navigate: (h: string) => navigated.push(h),
      back: () => {},
      refresh: () => {},
      current: () => '',
    } as unknown as Router,
  } as unknown as AppContext;
  return { ctx, store, audio, sfx, navigated };
}

function mount(html: string): HTMLElement {
  document.body.innerHTML = '<div id="root"></div>';
  const root = document.getElementById('root')!;
  root.innerHTML = html;
  return root;
}

function click(root: HTMLElement, selector: string): void {
  const el = root.querySelector<HTMLElement>(selector);
  expect(el, `expected ${selector}`).not.toBeNull();
  el!.click();
}

describe('parents PIN pad cap (Konan: pad accepted 5–6 digits)', () => {
  it('typing six digits shows only four dots; the first four are the PIN', () => {
    const { ctx, navigated } = makeCtx();
    ctx.gate.setPin('2468');
    ctx.gate.lock();
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    for (const ch of '246899') click(root, `[data-key="${ch}"]`);
    expect(root.querySelector('#pin-display')?.textContent).toBe('••••');
    click(root, '[data-key="ok"]');
    expect(navigated).toEqual(['parents']);
  });
});

describe('numbers completion repeat (Konan: tap after completion)', () => {
  it('tapping a counted picture after completion does not replay chime/message', () => {
    const { ctx, store, sfx } = makeCtx();
    const root = mount(renderNumbers(ctx, 2));
    bindNumbers(root, ctx, 2);
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    expect(store.hasStar('number-2')).toBe(true);
    expect(sfx.successes).toBe(1);
    const message = root.querySelector('#count-feedback')?.textContent;
    expect(message).toContain('أكملت العدّ');
    // Extra taps on already-counted pictures: no repeat celebration.
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    click(root, '[data-item="0"]');
    expect(sfx.successes).toBe(1);
    expect(root.querySelector('#count-feedback')?.textContent).toBe(message);
  });
});

describe('«عدّ معي» star (Konan vs SPEC S3)', () => {
  it('count-with-me alone earns no star; tapping every item afterwards does', async () => {
    const { ctx, store, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 3));
    bindNumbers(root, ctx, 3);
    click(root, '[data-action="count-with-me"]');
    for (let i = 0; i < 3; i++) {
      await vi.waitFor(() => expect(audio.playedToEnd).toHaveLength(i + 1));
      audio.endClip();
    }
    await vi.waitFor(() => {
      expect(root.querySelector('#count-feedback')?.textContent).toContain('دورك');
    });
    expect(store.hasStar('number-3')).toBe(false);
    expect(root.textContent).not.toContain('أكملت العدّ');
    // The child's own taps now earn the star.
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    expect(store.hasStar('number-3')).toBe(false);
    click(root, '[data-item="2"]');
    expect(store.hasStar('number-3')).toBe(true);
    expect(root.textContent).toContain('أكملت العدّ');
  });
});

describe('parents session re-lock (Konan: back to gate kept session open)', () => {
  it('open parents, go back to the gate, re-entering parents asks for the PIN', async () => {
    const backend = new MemoryBackend();
    const seed = new ProgressStore(backend);
    seed.setAgeGroup('5-7');
    new ParentGate(seed).setPin('2468');
    await seed.flush();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    window.location.hash = '#/parents-gate';
    const ctx = await boot(root, backend);
    try {
      expect(root.textContent).toContain('أدخل الرمز');
      for (const ch of '2468') click(root, `[data-key="${ch}"]`);
      click(root, '[data-key="ok"]');
      await vi.waitFor(() => {
        expect(window.location.hash).toBe('#/parents');
        expect(root.textContent).toContain('قسم الأهل');
        expect(root.textContent).not.toContain('أدخل الرمز');
      });
      expect(ctx.gate.isUnlocked()).toBe(true);
      // Back to the gate (Android back / back button lands here).
      window.location.hash = '#/parents-gate';
      await vi.waitFor(() => {
        expect(root.textContent).toContain('أدخل الرمز');
      });
      expect(ctx.gate.isUnlocked()).toBe(false);
      // Trying to enter parents again must ask for the PIN.
      window.location.hash = '#/parents';
      await vi.waitFor(() => {
        expect(window.location.hash).toBe('#/parents-gate');
        expect(root.textContent).toContain('أدخل الرمز');
      });
    } finally {
      ctx.router.stopWatch();
    }
  });
});
