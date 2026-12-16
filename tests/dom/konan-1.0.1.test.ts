// Konan defect regressions for v1.0.1 (2026-12-15/16 queue):
// recovery-question guessing, matching redrawTimer leak, setup route,
// surah double-tap, progress shape, card touch, SVG duplicate attrs,
// background time, parents section without PIN.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LETTERS } from '../../src/content/letters';
import { SURAHS } from '../../src/content/surahs';
import { SurahPlayer } from '../../src/game/surah-player';
import { boot } from '../../src/main';
import type { AppContext } from '../../src/components/ui';
import { Router } from '../../src/router';
import { makeResetQuestion, ParentGate } from '../../src/services/parent-gate';
import { ProgressStore, PROGRESS_KEY, sanitizeProgress } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';
import { bindLetterDetail, renderLetterDetail } from '../../src/screens/letter-detail';
import { bindParentsGate, renderParentsGate } from '../../src/screens/parents-gate';
import { bindSurahPlayer, renderSurahPlayer } from '../../src/screens/surah-player';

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
  handle(hash: string): void {
    this.navigated.push(hash.replace(/^#\/?/, ''));
  }
  register(): void {}
}

function makeCtx(audio: unknown = null) {
  const store = new ProgressStore(new MemoryBackend());
  const router = new StubRouter();
  const ctx = {
    store,
    audio: audio ?? {
      played: [] as string[],
      onEnded: null,
      async play() {
        return 'ok';
      },
      stop() {},
      isMissing() {
        return false;
      },
    },
    sfx: { click: () => {}, success: () => {} },
    timer: new PlayTimer(store),
    gate: new ParentGate(store),
    router: router as unknown as Router,
  } as unknown as AppContext;
  return { ctx, router, store };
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

describe('parents-gate recovery guessing (Konan 10:33)', () => {
  it('three wrong answers lock recovery; even the right answer is refused until the minute passes', () => {
    const store = new ProgressStore(new MemoryBackend());
    let nowMs = 1_000_000;
    const gate = new ParentGate(store, () => nowMs);
    gate.setPin('2468');
    const q = makeResetQuestion(() => 0.5);
    expect(gate.checkReset(q, q.answer + 1)).toBe(false);
    expect(gate.resetAttemptsLeft()).toBe(2);
    expect(gate.checkReset(q, q.answer + 2)).toBe(false);
    expect(gate.checkReset(q, q.answer + 3)).toBe(false);
    expect(gate.isResetLockedOut()).toBe(true);
    expect(gate.checkReset(q, q.answer)).toBe(false);
    nowMs += 60_000;
    expect(gate.isResetLockedOut()).toBe(false);
    expect(gate.checkReset(q, q.answer)).toBe(true);
  });

  it('a wrong answer on screen rotates to a new question and counts down attempts', () => {
    const { ctx } = makeCtx();
    ctx.gate.setPin('2468');
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    click(root, '[data-action="forgot"]');
    const q1 = root.querySelector('#reset-area h2')?.textContent ?? '';
    const m = q1.match(/(\d+) × (\d+)/)!;
    const wrong = String(Number(m[1]) * Number(m[2]) + 1);
    for (const ch of wrong) click(root, `[data-key="${ch}"]`);
    click(root, '[data-key="ok"]');
    expect(root.textContent).toContain('إجابة خاطئة');
    expect(root.textContent).toContain('تبقّى 2 محاولات');
    expect(root.querySelector('#reset-area h2')).not.toBeNull();
    expect(ctx.gate.verify('2468')).toBe(true);
  });
});

describe('matching game restart within 700ms (Konan 10:29)', () => {
  it('the previous game timer cannot overwrite the new round', () => {
    vi.useFakeTimers();
    try {
      const { ctx, store } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      click(root, '[data-action="start-game"]');
      click(root, '[data-option="alif"]'); // correct: redraw pending 700ms
      click(root, '[data-action="start-game"]'); // restart inside window
      expect(root.textContent).toContain('الجولة 1 من 3');
      vi.advanceTimersByTime(1500); // old timer would have fired here
      expect(root.textContent).toContain('الجولة 1 من 3');
      expect(root.querySelector('.big-star')).toBeNull();
      expect(store.hasStar('letter-alif')).toBe(false);
      // The new game is fully playable to completion.
      for (let round = 0; round < 3; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      expect(store.hasStar('letter-alif')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('restarting immediately after the final answer keeps the earned star (Konan 12:56)', () => {
    vi.useFakeTimers();
    try {
      const { ctx, store } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      click(root, '[data-action="start-game"]');
      // Two rounds settled normally; the third answer earns the star and
      // schedules showCompletion 700ms out.
      for (let round = 0; round < 2; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      click(root, '[data-option="alif"]'); // final answer: completion pending
      click(root, '[data-action="start-game"]'); // restart inside the 700ms window
      // The earned star must survive the restart, and the new game starts.
      expect(store.hasStar('letter-alif')).toBe(true);
      expect(store.totalStars()).toBe(1);
      expect(root.textContent).toContain('الجولة 1 من 3');
      vi.advanceTimersByTime(1500); // cancelled completion must not fire late
      expect(store.hasStar('letter-alif')).toBe(true);
      expect(store.totalStars()).toBe(1);
      expect(root.textContent).toContain('الجولة 1 من 3');
      expect(root.querySelector('.big-star')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('setup + parents route guards (Konan 04:39 + parents without PIN)', () => {
  it('direct #/setup after the age group is set lands on home; back cannot reopen setup', async () => {
    const backend = new MemoryBackend();
    const seed = new ProgressStore(backend);
    seed.setAgeGroup('5-7');
    await seed.flush();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    window.location.hash = '#/setup';
    const ctx = await boot(root, backend);
    expect(root.querySelector('.card-grid')).not.toBeNull();
    expect(root.textContent).not.toContain('يختار الأهل الفئة');
    expect(window.location.hash).toBe('#/home');
    ctx.router.stopWatch();
  });

  it('direct #/parents without a PIN verify bounces to the gate', async () => {
    const backend = new MemoryBackend();
    const seed = new ProgressStore(backend);
    seed.setAgeGroup('5-7');
    new ParentGate(seed).setPin('2468');
    await seed.flush();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    window.location.hash = '#/parents';
    const ctx = await boot(root, backend);
    expect(root.textContent).toContain('أدخل الرمز');
    expect(window.location.hash).toBe('#/parents-gate');
    ctx.router.stopWatch();
  });

  it('gate unlock is session-only and lock() re-locks', () => {
    const store = new ProgressStore(new MemoryBackend());
    const gate = new ParentGate(store);
    gate.setPin('2468');
    expect(gate.isUnlocked()).toBe(true);
    gate.lock();
    expect(gate.isUnlocked()).toBe(false);
    expect(gate.verify('2468')).toBe(true);
    expect(gate.isUnlocked()).toBe(true);
  });
});

describe('surah play double-tap (Konan 09:28)', () => {
  it('second tap during start stops; the stale first result cannot flip state or show unavailable', async () => {
    const resolvers: Array<(r: 'ok' | 'error') => void> = [];
    const audio = {
      onEnded: null as (() => void) | null,
      play() {
        return new Promise<'ok' | 'error'>((resolve) => resolvers.push(resolve));
      },
      stop() {},
      isMissing() {
        return false;
      },
    };
    const { ctx } = makeCtx(audio);
    ctx.store.setAgeGroup('5-7');
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="play"]');
    // Starting state is immediate: the button already offers stop.
    expect(root.querySelector('[data-action="play"]')?.textContent).toContain('إيقاف');
    click(root, '[data-action="play"]'); // stop, not a competing play
    expect(resolvers).toHaveLength(1);
    resolvers[0]('error'); // stale result of the stopped call
    await Promise.resolve();
    await Promise.resolve();
    expect(root.querySelector('[data-action="play"]')?.textContent).toContain('تشغيل الآية');
    expect(root.textContent).not.toContain('الصوت غير متوفر');
  });

  it('replay double-tap: newest play wins, stale error is ignored', async () => {
    const resolvers: Array<(r: 'ok' | 'error') => void> = [];
    const audio = {
      onEnded: null as (() => void) | null,
      play() {
        return new Promise<'ok' | 'error'>((resolve) => resolvers.push(resolve));
      },
      stop() {},
      isMissing() {
        return false;
      },
    };
    const { ctx } = makeCtx(audio);
    ctx.store.setAgeGroup('5-7');
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="replay"]');
    click(root, '[data-action="replay"]');
    expect(resolvers).toHaveLength(2);
    resolvers[1]('ok');
    await Promise.resolve();
    await Promise.resolve();
    expect(root.querySelector('[data-action="play"]')?.textContent).toContain('إيقاف');
    resolvers[0]('error'); // stale first call resolves last
    await Promise.resolve();
    await Promise.resolve();
    expect(root.querySelector('[data-action="play"]')?.textContent).toContain('إيقاف');
    expect(root.textContent).not.toContain('الصوت غير متوفر');
  });
});

describe('progress shape validation (Konan: تحميل تقدم بلا تحقق شكل)', () => {
  it('wrong-typed fields fall back per-field; valid fields survive', async () => {
    const backend = new MemoryBackend();
    await backend.set(
      PROGRESS_KEY,
      JSON.stringify({
        stars: { 'letter-alif': 123, 'letter-ba': 'yes', 'number-2': -5 },
        timeLimitMinutes: '15',
        ageGroup: '9-12',
        pinHash: 12345,
        playSecondsByDate: { '2026-12-16': 90, 'bad-date': 500, '2026-12-15': -10 },
      }),
    );
    const store = new ProgressStore(backend);
    await store.ready;
    expect(store.totalStars()).toBe(1);
    expect(store.hasStar('letter-alif')).toBe(true);
    expect(store.getTimeLimit()).toBe(30); // default, not the string
    expect(store.getAgeGroup()).toBeNull();
    expect(store.getPinHash()).toBeNull();
    expect(store.playSeconds('2026-12-16')).toBe(90);
    expect(store.playSeconds('2026-12-15')).toBe(0);
  });

  it('non-object JSON and array stars start fresh without crashing', () => {
    expect(sanitizeProgress('hello').stars).toEqual({});
    expect(sanitizeProgress([1, 2]).ageGroup).toBeNull();
    expect(sanitizeProgress({ stars: ['letter-alif'] }).stars).toEqual({});
    expect(sanitizeProgress({ timeLimitMinutes: null }).timeLimitMinutes).toBeNull();
    expect(sanitizeProgress({ pinHash: 'deadbeefcafe1234' }).pinHash).toBe('deadbeefcafe1234');
  });
});

describe('background time (Konan: زمن الخلفية)', () => {
  it('hidden time never counts; a throttled gap is capped at 30s per record', () => {
    vi.useFakeTimers();
    try {
      const store = new ProgressStore(new MemoryBackend());
      store.setTimeLimit(null);
      const timer = new PlayTimer(store);
      const router = new Router(timer, () => {});
      router.register('home', () => {});
      router.register('letters', () => {});
      router.handle('#/letters');
      vi.advanceTimersByTime(10_000);
      router.handleVisibility(true); // records 10s, pauses
      expect(timer.secondsPlayedToday()).toBe(10);
      vi.advanceTimersByTime(600_000); // 10 minutes in background
      router.tick();
      expect(timer.secondsPlayedToday()).toBe(10);
      router.handleVisibility(false);
      vi.advanceTimersByTime(5_000);
      router.handle('#/home');
      expect(timer.secondsPlayedToday()).toBe(15);
      // No visibility event (throttled WebView): one record caps at 30s.
      router.handle('#/letters');
      vi.advanceTimersByTime(600_000);
      router.handle('#/home');
      expect(timer.secondsPlayedToday()).toBe(45);
      router.stopWatch();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('card touch + SVG attributes + version consistency', () => {
  it('styles pin card touch behaviour (manipulation, no selection, inner pointer-events none)', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src', 'styles.css'), 'utf-8');
    expect(css).toContain('touch-action: manipulation');
    expect(css).toContain('user-select: none');
    expect(css).toMatch(/\.big-card > \*[\s\S]*?pointer-events: none/);
  });

  it('no shipped SVG carries a duplicate attribute (16/40 defect)', () => {
    const root = join(__dirname, '..', '..', 'public', 'art');
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(dir, e.name));
        else files.push(join(dir, e.name));
      }
    };
    walk(root);
    expect(files).toHaveLength(40);
    for (const file of files) {
      const text = readFileSync(file, 'utf-8');
      for (const tag of text.match(/<[^>]+>/g) ?? []) {
        const attrs = [...tag.matchAll(/\s([A-Za-z_:][\w:.-]*)=/g)].map((m) => m[1]);
        expect(new Set(attrs).size, `${file}: ${tag}`).toBe(attrs.length);
      }
    }
  });

  it('package.json, package-lock root and build.gradle agree on 1.0.1 / code 2 (tag must be v1.0.1)', () => {
    const base = join(__dirname, '..', '..');
    const pkg = JSON.parse(readFileSync(join(base, 'package.json'), 'utf-8')) as { version: string };
    const lock = JSON.parse(readFileSync(join(base, 'package-lock.json'), 'utf-8')) as {
      version: string;
      packages: Record<string, { version?: string }>;
    };
    const gradle = readFileSync(join(base, 'android', 'app', 'build.gradle'), 'utf-8');
    expect(pkg.version).toBe('1.0.1');
    expect(lock.version).toBe('1.0.1');
    expect(lock.packages[''].version).toBe('1.0.1');
    expect(gradle).toContain('versionName "1.0.1"');
    expect(gradle).toContain('versionCode 2');
  });
});
