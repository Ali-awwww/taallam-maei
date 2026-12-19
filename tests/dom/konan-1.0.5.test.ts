// Konan defect round v1.0.5 (2026-12-19): star plural, ayah prev/next
// disabled at the ends, heard dot updates without autoplay, last-letter
// button label, «أكمل من حيث وقفت», pinned delta tooling, star bar refresh
// on earning, fractional time limit, autoplay after completion, stuck
// demo highlight, lesson-time remainder, name button vs completion
// message, incomplete ✓ not counted, color card aria-label.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { LETTERS } from '../../src/content/letters';
import { SURAHS } from '../../src/content/surahs';
import { SurahPlayer } from '../../src/game/surah-player';
import type { AppContext } from '../../src/components/ui';
import { starWord } from '../../src/components/ui';
import type { Router } from '../../src/router';
import { Router as RealRouter } from '../../src/router';
import type { AudioEngine } from '../../src/services/audio';
import { ParentGate } from '../../src/services/parent-gate';
import { ProgressStore, sanitizeProgress } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';
import { bindColorsAnimals, renderColorsAnimals } from '../../src/screens/colors-animals';
import { bindHome, renderHome } from '../../src/screens/home';
import { bindLetterDetail, renderLetterDetail } from '../../src/screens/letter-detail';
import { bindNumbers, renderNumbers } from '../../src/screens/numbers';
import { bindParentsGate, renderParentsGate } from '../../src/screens/parents-gate';
import { bindSurahPlayer, renderSurahPlayer } from '../../src/screens/surah-player';

type PlayResult = 'ok' | 'missing' | 'error';

class StubAudio {
  played: string[] = [];
  result: PlayResult = 'ok';
  onEnded: (() => void) | null = null;
  private pendingEnd: ((r: PlayResult | 'stopped') => void) | null = null;
  async play(path: string): Promise<PlayResult> {
    this.stop(); // mirrors AudioEngine.play() settling a playToEnd wait
    this.played.push(path);
    return this.result;
  }
  playToEnd(path: string): Promise<PlayResult | 'stopped'> {
    this.played.push(path);
    return new Promise((resolve) => {
      this.pendingEnd = resolve;
    });
  }
  endClip(result: PlayResult = 'ok'): void {
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.(result);
  }
  stop(): void {
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.('stopped');
  }
  isMissing(): boolean {
    return false;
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
  store.setAgeGroup('5-7');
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

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('star plural (Konan 2026-12-19)', () => {
  it('1 نجمة، 2 نجمتان، 3-10 نجوم، 11+ نجمة', () => {
    expect(starWord(1)).toBe('نجمة');
    expect(starWord(2)).toBe('نجمتان');
    expect(starWord(5)).toBe('نجوم');
    expect(starWord(10)).toBe('نجوم');
    expect(starWord(11)).toBe('نجمة');
    expect(starWord(43)).toBe('نجمة');
  });

  it('home and star bar show the right form for 2 and 11', () => {
    const { ctx, store } = makeCtx();
    store.completeLesson('letter-alif');
    store.completeLesson('letter-ba');
    let root = mount(renderHome(ctx));
    expect(root.querySelector('.star-bar')?.textContent).toContain('2 نجمتان');
    expect(root.textContent).toContain('جمعت 2 نجمتان');
    for (let i = 0; i < 9; i++) store.completeLesson(`number-${i + 1}`);
    root = mount(renderHome(ctx));
    expect(root.querySelector('.star-bar')?.textContent).toContain('11 نجمة');
    expect(root.textContent).not.toContain('11 نجوم');
  });
});

describe('surah player ends + heard dot + autoplay (Konan)', () => {
  it('prev disabled on first ayah, next disabled on last', () => {
    const { ctx } = makeCtx();
    const surah = SURAHS[0];
    const player = new SurahPlayer(surah);
    let root = mount(renderSurahPlayer(ctx, surah, player));
    expect(root.querySelector<HTMLButtonElement>('[data-action="prev"]')!.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-action="next"]')!.disabled).toBe(false);
    player.goTo(surah.ayahs.length - 1);
    root = mount(renderSurahPlayer(ctx, surah, player));
    expect(root.querySelector<HTMLButtonElement>('[data-action="next"]')!.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-action="prev"]')!.disabled).toBe(false);
  });

  it('dot turns done when the ayah finishes, without autoplay or navigation', async () => {
    const { ctx, audio } = makeCtx();
    const surah = SURAHS[0];
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="play"]');
    await tick();
    expect(root.querySelectorAll('.dot.done')).toHaveLength(0);
    audio.fireEnded();
    expect(root.querySelectorAll('.dot')[0].classList.contains('done')).toBe(true);
  });

  it('autoplay advances even when every ayah was already heard', async () => {
    const { ctx, audio, router } = makeCtx();
    const surah = SURAHS[0];
    const player = new SurahPlayer(surah);
    surah.ayahs.forEach((_a, i) => player.markHeard(i));
    player.goTo(0);
    player.setAutoplay(true);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    await tick(); // autoplay starts ayah 1 on mount
    audio.fireEnded();
    expect(router.navigated).toContain(`surah/${surah.number}/2`);
  });

  it('earning the surah star refreshes the star bar at once', async () => {
    const { ctx, audio } = makeCtx();
    const surah = SURAHS.find((s) => s.ayahs.length === 3)!;
    const player = new SurahPlayer(surah);
    surah.ayahs.forEach((_a, i) => {
      if (i < surah.ayahs.length - 1) player.markHeard(i);
    });
    player.goTo(surah.ayahs.length - 1);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    expect(root.querySelector('.star-bar')?.textContent).toContain('0');
    click(root, '[data-action="play"]');
    await tick();
    audio.fireEnded();
    expect(ctx.store.hasStar(`surah-${surah.number}`)).toBe(true);
    expect(root.querySelector('.star-bar')?.textContent).toContain('1 نجمة');
  });
});

describe('last letter button (Konan)', () => {
  it('says «عودة إلى الحروف» on ي and «الحرف التالي» elsewhere', () => {
    const { ctx } = makeCtx();
    const ya = LETTERS[LETTERS.length - 1];
    let root = mount(renderLetterDetail(ctx, ya));
    expect(root.querySelector('[data-action="next-letter"]')?.textContent).toContain('عودة إلى الحروف');
    root = mount(renderLetterDetail(ctx, LETTERS[0]));
    expect(root.querySelector('[data-action="next-letter"]')?.textContent).toContain('الحرف التالي');
  });
});

describe('continue where you stopped (Konan feature)', () => {
  it('opens the first unfinished lesson (letter-3 after two done)', () => {
    const { ctx, router, store } = makeCtx();
    store.completeLesson('letter-alif');
    store.completeLesson('letter-ba');
    const root = mount(renderHome(ctx));
    bindHome(root, ctx);
    const btn = root.querySelector<HTMLElement>('[data-action="continue"]');
    expect(btn).not.toBeNull();
    expect(btn!.textContent).toContain('أكمل من حيث وقفت');
    btn!.click();
    expect(router.navigated).toContain('letter/ta');
    // Section cards stay as they were.
    expect(root.querySelectorAll('.big-card')).toHaveLength(5);
  });

  it('falls through letters -> numbers -> surahs in section order', () => {
    const { ctx, store } = makeCtx();
    LETTERS.forEach((l) => store.completeLesson(`letter-${l.id}`));
    let root = mount(renderHome(ctx));
    expect(root.querySelector<HTMLElement>('[data-action="continue"]')!.dataset.go).toBe('numbers/1');
    for (let n = 1; n <= 10; n++) store.completeLesson(`number-${n}`);
    root = mount(renderHome(ctx));
    expect(root.querySelector<HTMLElement>('[data-action="continue"]')!.dataset.go).toBe(
      `surah/${SURAHS[0].number}/1`,
    );
  });

  it('no continue button when everything is complete', () => {
    const { ctx, store } = makeCtx();
    LETTERS.forEach((l) => store.completeLesson(`letter-${l.id}`));
    for (let n = 1; n <= 10; n++) store.completeLesson(`number-${n}`);
    SURAHS.forEach((s) => store.completeLesson(`surah-${s.number}`));
    const root = mount(renderHome(ctx));
    expect(root.querySelector('[data-action="continue"]')).toBeNull();
    expect(root.textContent).toContain('أكملت كل الدروس');
  });
});

describe('numbers: star bar, demo highlight, name button (Konan)', () => {
  it('completing a number refreshes star bar and title star without navigation', () => {
    const { ctx } = makeCtx();
    const root = mount(renderNumbers(ctx, 2));
    bindNumbers(root, ctx, 2);
    expect(root.querySelector('.star-bar')?.textContent).toContain('0');
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    expect(ctx.store.hasStar('number-2')).toBe(true);
    expect(root.querySelector('.star-bar')?.textContent).toContain('1 نجمة');
    expect(root.querySelector('h2')?.textContent).toContain('⭐');
  });

  it('interrupting «عدّ معي» clears the demo highlight', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 3));
    bindNumbers(root, ctx, 3);
    click(root, '[data-action="count-with-me"]');
    await tick();
    expect(root.querySelectorAll('.demo-counted').length).toBeGreaterThan(0);
    audio.endClip('ok');
    await tick();
    // Child taps an item mid-demo: highlight must not stay stuck.
    click(root, '[data-item="2"]');
    await tick();
    expect(root.querySelectorAll('.demo-counted')).toHaveLength(0);
  });

  it('name button with missing audio does not erase the completion message', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 1));
    bindNumbers(root, ctx, 1);
    click(root, '[data-item="0"]');
    expect(root.querySelector('#count-feedback')?.textContent).toContain('أكملت العدّ');
    audio.result = 'missing';
    click(root, '[data-action="play-name"]');
    await tick();
    await tick();
    expect(root.querySelector('#count-feedback')?.textContent).toContain('أكملت العدّ');
  });
});

describe('letter game star refreshes the star bar (Konan)', () => {
  it('star bar shows the new total on the completion panel', () => {
    const { ctx } = makeCtx();
    const root = mount(renderLetterDetail(ctx, LETTERS[0]));
    bindLetterDetail(root, ctx, LETTERS[0]);
    vi.useFakeTimers();
    try {
      click(root, '[data-action="start-game"]');
      for (let round = 0; round < 3; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      expect(ctx.store.hasStar('letter-alif')).toBe(true);
      expect(root.querySelector('.star-bar')?.textContent).toContain('1 نجمة');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('fractional time limit (Konan)', () => {
  it('0.5 falls back to the 30 default instead of locking forever', () => {
    expect(sanitizeProgress({ timeLimitMinutes: 0.5 }).timeLimitMinutes).toBe(30);
    expect(sanitizeProgress({ timeLimitMinutes: 0 }).timeLimitMinutes).toBe(30);
    expect(sanitizeProgress({ timeLimitMinutes: 45.9 }).timeLimitMinutes).toBe(45);
    expect(sanitizeProgress({ timeLimitMinutes: null }).timeLimitMinutes).toBeNull();
  });
});

describe('lesson-time remainder (Konan)', () => {
  it('rapid sub-second navigations accumulate into recorded seconds', () => {
    const store = new ProgressStore(new MemoryBackend());
    const timer = new PlayTimer(store);
    const router = new RealRouter(timer, () => {});
    router.register('letters', () => {});
    router.register('numbers', () => {});
    let now = 1_000_000;
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      router.handle('#/letters');
      // Five hops of 400ms each = 2s of lesson time, none >= 1s alone.
      for (let i = 0; i < 5; i++) {
        now += 400;
        router.handle(i % 2 === 0 ? '#/numbers/1' : '#/letters');
      }
      now += 400;
      router.handle('#/home');
      expect(timer.secondsPlayedToday()).toBeGreaterThanOrEqual(2);
    } finally {
      spy.mockRestore();
      router.stopWatch();
    }
  });
});

describe('incomplete ✓ at the parents gate (Konan)', () => {
  it('empty/short PIN shows «أكمل الأرقام» and counts no attempt', () => {
    const { ctx, store } = makeCtx();
    ctx.gate.setPin('2468');
    ctx.gate.lock();
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    click(root, '[data-key="ok"]');
    expect(root.querySelector('#gate-error')?.textContent).toContain('أكمل الأرقام');
    click(root, '[data-key="2"]');
    click(root, '[data-key="ok"]');
    expect(root.querySelector('#gate-error')?.textContent).toContain('أكمل الأرقام');
    expect(store.getParentGateLock().failedAttempts).toBe(0);
  });

  it('empty recovery answer counts no reset attempt', () => {
    const { ctx, store } = makeCtx();
    ctx.gate.setPin('2468');
    ctx.gate.lock();
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    click(root, '[data-action="forgot"]');
    click(root, '[data-key="ok"]');
    expect(root.querySelector('#gate-error')?.textContent).toContain('أكمل الأرقام');
    expect(store.getParentGateLock().resetFailedAttempts).toBe(0);
  });
});

describe('color cards aria-label (Konan)', () => {
  it('every color card names its color for screen readers, label hidden for 3-5', () => {
    const { ctx, store } = makeCtx();
    store.setAgeGroup('3-5');
    const root = mount(renderColorsAnimals(ctx, 'colors'));
    bindColorsAnimals(root, ctx, 'colors');
    const cards = [...root.querySelectorAll<HTMLButtonElement>('[data-audio]')];
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.getAttribute('aria-label')).toBe(card.dataset.name);
      expect(card.querySelector('.label')).toBeNull();
    }
  });
});

describe('delta tooling pinned (Konan)', () => {
  it('workflow runs the in-repo script and a hash-pinned bsdiff4, no raw download', () => {
    const wf = readFileSync('.github/workflows/android-release.yml', 'utf8');
    expect(wf).not.toContain('raw.githubusercontent.com');
    expect(wf).toContain('tools/make-delta.py');
    expect(wf).toContain('--require-hashes -r tools/delta-requirements.txt');
    const req = readFileSync('tools/delta-requirements.txt', 'utf8');
    expect(req).toMatch(/bsdiff4==[0-9.]+/);
    expect(req).toContain('--hash=sha256:');
    const script = readFileSync('tools/make-delta.py', 'utf8');
    expect(script.length).toBeGreaterThan(1000);
  });
});
