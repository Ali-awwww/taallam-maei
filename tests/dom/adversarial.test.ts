// QA adversarial regression tests for «تعلّم معي» v1.0.0 — QA-1.0.0.
// Written by the independent QA tester; adopted as permanent regression
// tests by the R3 fix round (FIX-1.0.0-R3). They pin the QA-1..QA-5 defects:
// a stale AudioEngine.onEnded must never complete a surah from another
// screen, rapid taps must not break the matching game, counting by touch
// must count aloud, and a stale pending name audio must never play.
// Expected: 14/14 green.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LETTERS } from '../../src/content/letters';
import { NUMBERS } from '../../src/content/numbers';
import { COLORS } from '../../src/content/colors';
import { ANIMALS } from '../../src/content/animals';
import { SURAHS } from '../../src/content/surahs';
import { boot } from '../../src/main';
import type { AppContext } from '../../src/components/ui';
import { AudioEngine } from '../../src/services/audio';
import { ParentGate } from '../../src/services/parent-gate';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';
import { Router } from '../../src/router';
import { bindLetterDetail, renderLetterDetail } from '../../src/screens/letter-detail';
import { bindNumbers, renderNumbers } from '../../src/screens/numbers';
import { bindParentsGate, renderParentsGate } from '../../src/screens/parents-gate';

// ---- fake audio element (records instances, lets the test fire 'ended') ----
class FakeAudioEl {
  static created: FakeAudioEl[] = [];
  src = '';
  preload = '';
  onended: (() => void) | null = null;
  paused = false;
  private listeners: Record<string, Array<() => void>> = {};
  constructor(src?: string) {
    if (src) this.src = src;
    FakeAudioEl.created.push(this);
  }
  play(): Promise<void> {
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
  addEventListener(type: string, cb: () => void): void {
    (this.listeners[type] ??= []).push(cb);
  }
  fireEnded(): void {
    this.onended?.();
  }
  fireError(): void {
    for (const cb of this.listeners['error'] ?? []) cb();
  }
}

type PlayResult = 'ok' | 'missing' | 'error';
class StubAudio {
  played: string[] = [];
  stopCalls = 0;
  result: PlayResult = 'ok';
  onEnded: (() => void) | null = null;
  private readonly missingSet = new Set<string>();
  async play(path: string): Promise<PlayResult> {
    this.played.push(path);
    if (this.result === 'missing') this.missingSet.add(path);
    return this.result;
  }
  preload(): void {}
  stop(): void {
    this.stopCalls++;
  }
  isMissing(path: string): boolean {
    return this.missingSet.has(path);
  }
  fireEnded(): void {
    this.onEnded?.();
  }
}

class StubRouter {
  navigated: string[] = [];
  navigate(hash: string): void {
    this.navigated.push(hash);
  }
  back(): void {}
  refresh(): void {}
  current(): string {
    return '';
  }
  handle(): void {}
  register(): void {}
}

function makeCtx(): { ctx: AppContext; audio: StubAudio; router: StubRouter; store: ProgressStore } {
  const store = new ProgressStore(new MemoryBackend());
  const audio = new StubAudio();
  const router = new StubRouter();
  const ctx = {
    store,
    audio: audio as unknown as AudioEngine,
    sfx: { click: () => {}, success: () => {} },
    timer: new PlayTimer(store),
    gate: new ParentGate(store),
    router: router as unknown as Router,
  } as unknown as AppContext;
  return { ctx, audio, router, store };
}

function mount(html: string): HTMLElement {
  document.body.innerHTML = '<div id="root"></div>';
  const root = document.getElementById('root')!;
  root.innerHTML = html;
  return root;
}

function click(root: HTMLElement, selector: string): void {
  const el = root.querySelector<HTMLElement>(selector);
  expect(el, `expected element ${selector}`).not.toBeNull();
  el!.click();
}

afterEach(() => {
  document.body.innerHTML = '';
  window.location.hash = '';
  FakeAudioEl.created = [];
});

describe('QA adversarial — stale onEnded across screens (F6 bypass?)', () => {
  async function bootApp(): Promise<{ ctx: AppContext; root: HTMLElement }> {
    (globalThis as unknown as { Audio: unknown }).Audio = FakeAudioEl;
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '';
    const root = document.getElementById('app')!;
    const ctx = await boot(root, new MemoryBackend());
    (root.querySelector('[data-age="3-5"]') as HTMLElement).click();
    await vi.waitFor(() => {
      expect(root.querySelector('.card-grid')).not.toBeNull();
    });
    return { ctx, root };
  }

  it('Q1: leaving the surah player, then finishing ANY other sound must NOT mark the current ayah heard', async () => {
    const { ctx, root } = await bootApp();
    try {
      ctx.router.navigate('surah/112');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('سورة الإخلاص');
      });
      click(root, '[data-action="play"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(1);
      });
      const ayah1El = FakeAudioEl.created[FakeAudioEl.created.length - 1];
      ayah1El.fireEnded();
      click(root, '[data-action="next"]');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('الآية 2 من 4');
      });
      ctx.router.navigate('letter/alif');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('استمع للحرف');
      });
      click(root, '[data-action="play-letter"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(3);
      });
      const letterEl = FakeAudioEl.created[FakeAudioEl.created.length - 1];
      letterEl.fireEnded();
      // Decisive check: hear ayahs 3 and 4 for real, never ayah 2.
      // If the stale fire marked ayah 2 heard, the surah now completes
      // and a star is awarded — without ayah 2 ever being heard.
      ctx.router.navigate('surah/112/3');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('الآية 3 من 4');
      });
      click(root, '[data-action="play"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(4);
      });
      FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded();
      click(root, '[data-action="next"]');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('الآية 4 من 4');
      });
      click(root, '[data-action="play"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(5);
      });
      FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded();
      expect(ctx.store.hasStar('surah-112')).toBe(false);
    } finally {
      ctx.router.stopWatch();
    }
  });

  it('Q1b: chaining the stale-ended trick must NOT earn the surah star without listening', async () => {
    const { ctx, root } = await bootApp();
    try {
      ctx.router.navigate('surah/112');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('سورة الإخلاص');
      });
      click(root, '[data-action="play"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(1);
      });
      FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded(); // ayah 1 heard
      for (let ayah = 2; ayah <= 4; ayah++) {
        click(root, '[data-action="next"]');
        await vi.waitFor(() => {
          expect(root.textContent).toContain(`الآية ${ayah} من 4`);
        });
        ctx.router.navigate('letter/alif');
        await vi.waitFor(() => {
          expect(root.textContent).toContain('استمع للحرف');
        });
        click(root, '[data-action="play-letter"]');
        await vi.waitFor(() => {
          expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(3);
        });
        FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded();
        ctx.router.navigate(`surah/112/${ayah}`);
        await vi.waitFor(() => {
          expect(root.textContent).toContain(`الآية ${ayah} من 4`);
        });
      }
      expect(ctx.store.hasStar('surah-112')).toBe(false);
    } finally {
      ctx.router.stopWatch();
    }
  });

  it('Q2: with autoplay on, finishing a sound on ANOTHER screen must NOT yank the child back to the surah', async () => {
    const { ctx, root } = await bootApp();
    try {
      ctx.router.navigate('surah/112');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('سورة الإخلاص');
      });
      click(root, '[data-action="autoplay"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(1);
      });
      FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded(); // ayah 1 ends -> auto-advance
      await vi.waitFor(() => {
        expect(root.textContent).toContain('الآية 2 من 4');
      });
      ctx.router.navigate('letter/alif');
      await vi.waitFor(() => {
        expect(root.textContent).toContain('استمع للحرف');
      });
      click(root, '[data-action="play-letter"]');
      await vi.waitFor(() => {
        expect(FakeAudioEl.created.length).toBeGreaterThanOrEqual(3);
      });
      FakeAudioEl.created[FakeAudioEl.created.length - 1].fireEnded();
      await new Promise((r) => setTimeout(r, 150));
      expect(ctx.router.current()).toBe('letter/alif');
      expect(root.textContent).toContain('استمع للحرف');
      expect(root.textContent).not.toContain('سورة الإخلاص');
    } finally {
      ctx.router.stopWatch();
    }
  });
});

describe('QA adversarial — rapid taps on the matching game', () => {
  it('Q3: three rapid taps on the correct option in round 1 must NOT complete the lesson', () => {
    vi.useFakeTimers();
    try {
      const { ctx, store } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      click(root, '[data-action="start-game"]');
      const correct = root.querySelector('[data-option="alif"]') as HTMLElement;
      correct.click();
      correct.click();
      correct.click();
      expect(store.hasStar('letter-alif')).toBe(false);
      expect(store.totalStars()).toBe(0);
      vi.advanceTimersByTime(800);
      // Konan 2026-12-17: only round 1 was answered — round 2 is on
      // screen, no win panel, no star.
      expect(root.textContent).toContain('الجولة 2 من 3');
      expect(root.querySelector('.big-star')).toBeNull();
      expect(store.hasStar('letter-alif')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Q3c: after the rapid triple-tap, the pending redraw timers must not erase the win panel', () => {
    vi.useFakeTimers();
    try {
      const { ctx } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      click(root, '[data-action="start-game"]');
      const correct = root.querySelector('[data-option="alif"]') as HTMLElement;
      correct.click();
      correct.click();
      correct.click();
      vi.advanceTimersByTime(800);
      // Konan 2026-12-17: the triple-tap answered round 1 only; finish
      // rounds 2 and 3 for real, then the win panel must survive.
      expect(root.querySelector('.big-star')).toBeNull();
      click(root, '[data-option="alif"]');
      vi.advanceTimersByTime(800);
      click(root, '[data-option="alif"]');
      vi.advanceTimersByTime(800);
      expect(root.querySelector('.big-star')).not.toBeNull();
      expect(root.querySelector('[data-action="game-next"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Q3b: after a correct tap, the completion panel must survive the pending redraw timer', () => {
    vi.useFakeTimers();
    try {
      const { ctx, store } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      click(root, '[data-action="start-game"]');
      for (let round = 0; round < 3; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      expect(store.hasStar('letter-alif')).toBe(true);
      expect(root.querySelector('.big-star')).not.toBeNull();
      vi.advanceTimersByTime(5000);
      expect(root.querySelector('.big-star')).not.toBeNull();
      expect(root.querySelector('[data-action="game-next"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Q4: a storm of wrong taps (10x) must not advance the game or award anything', () => {
    const { ctx, store } = makeCtx();
    const item = LETTERS[0];
    const root = mount(renderLetterDetail(ctx, item));
    bindLetterDetail(root, ctx, item);
    click(root, '[data-action="start-game"]');
    for (let i = 0; i < 10; i++) {
      const wrong = root.querySelector('[data-option]:not([data-option="alif"])') as HTMLElement;
      wrong.click();
    }
    expect(root.textContent).toContain('حاول مرة أخرى');
    expect(root.textContent).toContain('الجولة 1 من 3');
    expect(store.totalStars()).toBe(0);
  });
});

describe('QA adversarial — numbers screen', () => {
  it('Q5: tapping an apple must count ALOUD (SC3) — the name audio is attempted', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 3));
    bindNumbers(root, ctx, 3);
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    await vi.waitFor(() => {
      expect(audio.played).toContain('audio/numbers/1-name.mp3');
    });
    expect(audio.played).toContain('audio/numbers/2-name.mp3');
  });

  it('Q6: a row tap whose navigation is aborted must not leave a stale name audio for a later screen', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 1));
    bindNumbers(root, ctx, 1);
    click(root, '[data-number="3"]'); // pending=3, but the re-render never happens (aborted nav)
    const fresh = mount(renderNumbers(ctx, 1));
    bindNumbers(fresh, ctx, 1);
    await new Promise((r) => setTimeout(r, 50));
    expect(audio.played).not.toContain('audio/numbers/3-name.mp3');
  });
});

describe('QA adversarial — parents gate', () => {
  function enterPin(root: HTMLElement, pin: string): void {
    for (const ch of pin) click(root, `[data-key="${ch}"]`);
    click(root, '[data-key="ok"]');
  }

  it('Q7: the pad caps entry at 4 digits (Konan) — extra digits are never taken', () => {
    const { ctx, router } = makeCtx();
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    for (const ch of '123456') click(root, `[data-key="${ch}"]`);
    expect(root.querySelector('#pin-display')?.textContent).toBe('••••');
    click(root, '[data-key="ok"]');
    // Setup took exactly the first four digits as the PIN.
    expect(ctx.gate.needsSetup()).toBe(false);
    expect(ctx.gate.verify('1234')).toBe(true);
    expect(router.navigated).toEqual(['parents']);
  });

  it('Q8: five wrong PINs in a row keep the gate closed (no bypass, no lockout crash)', () => {
    const { ctx, router } = makeCtx();
    ctx.gate.setPin('2468');
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    for (let i = 0; i < 5; i++) enterPin(root, '0000');
    expect(router.navigated).toEqual([]);
    expect(root.textContent).toContain('رمز خاطئ');
    enterPin(root, '2468');
    expect(router.navigated).toEqual(['parents']);
  });
});

describe('QA adversarial — age-group switch mid-use', () => {
  it('Q9: switching 3-5 -> 5-7 re-renders the letter detail with the written word', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderLetterDetail(ctx, LETTERS[0]));
    expect(root.querySelector('.big-word')).toBeNull();
    ctx.store.setAgeGroup('5-7');
    root = mount(renderLetterDetail(ctx, LETTERS[0]));
    expect(root.querySelector('.big-word')?.textContent).toContain('أسد');
  });
});

describe('QA content inventory (programmatic)', () => {
  it('Q10: every image/audio path in the content modules resolves; 21 surah MP3s present, 84 pending', () => {
    const pub = (p: string): string => join(__dirname, '..', '..', 'public', p);
    const missingImages: string[] = [];
    const missingAudio: string[] = [];
    const presentAudio: string[] = [];
    const check = (paths: string[]): void => {
      for (const p of paths) {
        if (p.endsWith('.svg')) {
          if (!existsSync(pub(p))) missingImages.push(p);
        } else if (p.endsWith('.mp3')) {
          if (existsSync(pub(p))) presentAudio.push(p);
          else missingAudio.push(p);
        }
      }
    };
    check(LETTERS.flatMap((l) => [l.image, l.audioLetter, l.audioWord]));
    check(NUMBERS.flatMap((n) => [n.image, n.audioName]));
    check(COLORS.map((c) => c.audio));
    check(ANIMALS.flatMap((a) => [a.image, a.audio]));
    check(SURAHS.flatMap((s) => s.ayahs.map((a) => a.audio)));
    expect(missingImages).toEqual([]);
    expect(presentAudio).toHaveLength(21);
    expect(missingAudio).toHaveLength(84);
    const onDisk = readdirSync(join(__dirname, '..', '..', 'public', 'art'), { recursive: true })
      .filter((f) => String(f).endsWith('.svg'))
      .map((f) => `art/${String(f)}`);
    const srcText = ['src/content/letters.ts', 'src/content/numbers.ts', 'src/content/animals.ts', 'src/screens/home.ts', 'src/screens/stars.ts', 'src/screens/time-up.ts']
      .map((f) => readFileSync(join(__dirname, '..', '..', f), 'utf-8'))
      .join('\n');
    const unreferenced = onDisk.filter((p) => {
      if (p === 'art/guide.svg' || p === 'art/apple.svg') return false;
      return !srcText.includes(p) && !LETTERS.some((l) => l.image === p) && !ANIMALS.some((a) => a.image === p);
    });
    expect(unreferenced).toEqual([]);
    expect(onDisk).toHaveLength(40);
  });
});

describe('QA timer — 15-minute limit + reopen mid-session', () => {
  it('Q11: 15-minute limit, close and reopen mid-session: played time and lock survive', async () => {
    const backend = new MemoryBackend();
    const store = new ProgressStore(backend);
    store.setTimeLimit(15);
    // Fixed noon: recordSeconds splits across midnight, so a real clock
    // in the first 15 minutes of the day would lose part of the session.
    const noon = () => new Date(2026, 0, 15, 12, 0, 0);
    const timer = new PlayTimer(store, noon);
    timer.recordSeconds(14 * 60 + 30);
    expect(timer.isLocked()).toBe(false);
    await store.flush();
    const reopened = new ProgressStore(backend);
    await reopened.ready;
    const reopenedTimer = new PlayTimer(reopened, noon);
    expect(reopenedTimer.secondsPlayedToday()).toBe(870);
    expect(reopenedTimer.isLocked()).toBe(false);
    reopenedTimer.recordSeconds(30);
    expect(reopenedTimer.isLocked()).toBe(true);
    let lockedCalls = 0;
    const router = new Router(reopenedTimer, () => {
      lockedCalls++;
    });
    const entered: string[] = [];
    router.register('letters', () => entered.push('letters'));
    router.navigate('letters');
    expect(lockedCalls).toBe(1);
    expect(entered).toEqual([]);
  });
});
