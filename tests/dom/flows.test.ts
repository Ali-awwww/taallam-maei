import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LETTERS } from '../../src/content/letters';
import { SurahPlayer } from '../../src/game/surah-player';
import { SURAHS } from '../../src/content/surahs';
import { boot } from '../../src/main';
import type { AppContext } from '../../src/components/ui';
import { Router } from '../../src/router';
import { AudioEngine } from '../../src/services/audio';
import { ParentGate } from '../../src/services/parent-gate';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { PlayTimer } from '../../src/services/timer';
import { renderColorsAnimals } from '../../src/screens/colors-animals';
import { bindHome, renderHome } from '../../src/screens/home';
import { bindLetterDetail, renderLetterDetail } from '../../src/screens/letter-detail';
import { bindLetters, renderLetters } from '../../src/screens/letters';
import { bindNumbers, renderNumbers } from '../../src/screens/numbers';
import { bindParentsGate, renderParentsGate } from '../../src/screens/parents-gate';
import { bindStars, renderStars } from '../../src/screens/stars';
import { bindSurahPlayer, renderSurahPlayer } from '../../src/screens/surah-player';

type PlayResult = 'ok' | 'missing' | 'error';

class StubAudio {
  played: string[] = [];
  playedToEnd: string[] = [];
  stopCalls = 0;
  result: PlayResult = 'ok';
  onEnded: (() => void) | null = null;
  private readonly missingSet = new Set<string>();
  private pendingEnd: ((result: PlayResult | 'stopped') => void) | null = null;

  async play(path: string): Promise<PlayResult> {
    this.played.push(path);
    if (this.result === 'missing') this.missingSet.add(path);
    return this.result;
  }

  // Mirrors AudioEngine.playToEnd: resolves only when the test ends the
  // clip via endClip(), or as 'stopped' when stop() interrupts it.
  playToEnd(path: string): Promise<PlayResult | 'stopped'> {
    this.playedToEnd.push(path);
    return new Promise((resolve) => {
      this.pendingEnd = resolve;
    });
  }
  endClip(result: PlayResult = 'ok'): void {
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.(result);
  }

  preload(): void {}
  stop(): void {
    this.stopCalls++;
    const resolve = this.pendingEnd;
    this.pendingEnd = null;
    resolve?.('stopped');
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
  backCalled = false;
  refreshed = 0;
  navigate(hash: string): void {
    this.navigated.push(hash);
  }
  back(): void {
    this.backCalled = true;
  }
  refresh(): void {
    this.refreshed++;
  }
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

describe('boot (main.ts, F4)', () => {
  it('first run shows the age-group setup; picking one opens home and persists it', async () => {
    const backend = new MemoryBackend();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    const ctx = await boot(root, backend);
    expect(root.textContent).toContain('أهلاً بك');
    expect(root.querySelector('.card-grid')).toBeNull();
    (root.querySelector('[data-age="3-5"]') as HTMLElement).click();
    expect(ctx.store.getAgeGroup()).toBe('3-5');
    await vi.waitFor(() => {
      expect(root.querySelector('.card-grid')).not.toBeNull();
    });
    await ctx.store.flush();
    const reopened = new ProgressStore(backend);
    await reopened.ready;
    expect(reopened.getAgeGroup()).toBe('3-5');
    ctx.router.stopWatch();
  });
});

describe('home flow (S0)', () => {
  it('renders 5 child section cards; parents entry is a small corner button, not a 6th card (F10)', () => {
    const { ctx, router } = makeCtx();
    const root = mount(renderHome(ctx));
    bindHome(root, ctx);
    expect(root.querySelectorAll('.big-card')).toHaveLength(5);
    const corner = root.querySelector('.parents-corner [data-go="parents-gate"]');
    expect(corner).not.toBeNull();
    expect(corner?.classList.contains('big-card')).toBe(false);
    expect(corner?.classList.contains('small')).toBe(true);
    click(root, '[data-go="letters"]');
    expect(router.navigated).toEqual(['letters']);
    click(root, '.parents-corner [data-go="parents-gate"]');
    expect(router.navigated).toEqual(['letters', 'parents-gate']);
  });

  it('shows the 0-star empty state with a nudge to start', () => {
    const { ctx } = makeCtx();
    const root = mount(renderHome(ctx));
    expect(root.textContent).toContain('0 نجمة');
    expect(root.textContent).toContain('ابدأ أول درس');
  });
});

describe('letters flow (S1+S2, SC1+SC2)', () => {
  it('list shows 28 tiles; tapping one navigates to its detail', () => {
    const { ctx, router } = makeCtx();
    const root = mount(renderLetters(ctx));
    bindLetters(root, ctx);
    expect(root.querySelectorAll('[data-letter]')).toHaveLength(28);
    click(root, '[data-letter="alif"]');
    expect(router.navigated).toEqual(['letter/alif']);
  });

  it('letter detail shows the letter, word and picture; missing audio degrades in place', async () => {
    const { ctx, audio } = makeCtx();
    audio.result = 'missing';
    const item = LETTERS[0];
    const root = mount(renderLetterDetail(ctx, item));
    bindLetterDetail(root, ctx, item);
    expect(root.textContent).toContain('أسد');
    expect(root.querySelector('img')?.getAttribute('src')).toBe('art/letters/alif.svg');
    click(root, '[data-action="play-letter"]');
    await vi.waitFor(() => {
      expect(root.querySelector('[data-action="play-letter"]')?.textContent).toContain('الصوت غير متوفر');
    });
    expect(audio.played).toContain('audio/letters/alif-letter.mp3');
  });

  it('completing the matching game records a star and shows the big star (SC2)', () => {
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
      expect(store.totalStars()).toBe(1);
      expect(root.querySelector('.big-star')).not.toBeNull();
      expect(root.textContent).toContain('أكملت الدرس');
    } finally {
      vi.useRealTimers();
    }
  });

  it('a wrong tap shows "حاول مرة أخرى" and does not advance', () => {
    const { ctx, store } = makeCtx();
    const item = LETTERS[0];
    const root = mount(renderLetterDetail(ctx, item));
    bindLetterDetail(root, ctx, item);
    click(root, '[data-action="start-game"]');
    const wrong = root.querySelector('[data-option]:not([data-option="alif"])') as HTMLElement;
    wrong.click();
    expect(root.textContent).toContain('حاول مرة أخرى');
    expect(store.totalStars()).toBe(0);
  });

  it('after completing the game the static "next letter" button hides — only the panel offers it (F12)', () => {
    vi.useFakeTimers();
    try {
      const { ctx } = makeCtx();
      const item = LETTERS[0];
      const root = mount(renderLetterDetail(ctx, item));
      bindLetterDetail(root, ctx, item);
      expect(root.querySelector<HTMLElement>('.next-letter-wrap')?.style.display).not.toBe('none');
      click(root, '[data-action="start-game"]');
      for (let round = 0; round < 3; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      expect(root.querySelector('[data-action="game-next"]')).not.toBeNull();
      expect(root.querySelector<HTMLElement>('.next-letter-wrap')?.style.display).toBe('none');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('numbers flow (S3, SC3)', () => {
  it('tapping every apple for a number records its star', () => {
    const { ctx, store } = makeCtx();
    const root = mount(renderNumbers(ctx, 2));
    bindNumbers(root, ctx, 2);
    expect(root.querySelectorAll('[data-number]')).toHaveLength(10);
    expect(root.querySelectorAll('[data-item]')).toHaveLength(2);
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    expect(store.hasStar('number-2')).toBe(true);
    expect(root.textContent).toContain('أكملت العدّ');
  });

  it('tapping a number in the row plays its name audio (F11)', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 1));
    bindNumbers(root, ctx, 1);
    click(root, '[data-number="3"]');
    // The tap navigates, so the router re-renders the screen at 3.
    const rerendered = mount(renderNumbers(ctx, 3));
    bindNumbers(rerendered, ctx, 3);
    await vi.waitFor(() => {
      expect(audio.played).toContain('audio/numbers/3-name.mp3');
    });
  });

  it('a missing number-name audio degrades to "الصوت غير متوفر" (F11)', async () => {
    const { ctx, audio } = makeCtx();
    audio.result = 'missing';
    const root = mount(renderNumbers(ctx, 1));
    bindNumbers(root, ctx, 1);
    click(root, '[data-number="3"]');
    const rerendered = mount(renderNumbers(ctx, 3));
    bindNumbers(rerendered, ctx, 3);
    await vi.waitFor(() => {
      expect(rerendered.textContent).toContain('الصوت غير متوفر');
    });
  });

  it('tapping the already-selected number plays its name at once and leaves no stale audio for the next screen (N2)', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 2));
    bindNumbers(root, ctx, 2);
    click(root, '[data-number="2"]');
    // Same-number tap: the router navigate is a no-op, so the name must
    // play directly here — not sit pending for a later screen.
    await vi.waitFor(() => {
      expect(audio.played).toContain('audio/numbers/2-name.mp3');
    });
    // Entering a different number's screen (no row tap in between) must
    // not replay the old number's name.
    const rerendered = mount(renderNumbers(ctx, 5));
    bindNumbers(rerendered, ctx, 5);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(audio.played.filter((p) => p === 'audio/numbers/2-name.mp3')).toHaveLength(1);
    expect(audio.played).not.toContain('audio/numbers/5-name.mp3');
  });

  it('tap 2, tap 2 again, then tap 5: the name played is 5’s, not 2’s (N2)', async () => {
    const { ctx, audio } = makeCtx();
    const root = mount(renderNumbers(ctx, 2));
    bindNumbers(root, ctx, 2);
    click(root, '[data-number="2"]');
    click(root, '[data-number="2"]');
    await vi.waitFor(() => {
      expect(audio.played.filter((p) => p === 'audio/numbers/2-name.mp3')).toHaveLength(2);
    });
    click(root, '[data-number="5"]');
    const rerendered = mount(renderNumbers(ctx, 5));
    bindNumbers(rerendered, ctx, 5);
    await vi.waitFor(() => {
      expect(audio.played).toContain('audio/numbers/5-name.mp3');
    });
    expect(audio.played.filter((p) => p === 'audio/numbers/2-name.mp3')).toHaveLength(2);
  });

  it('«عدّ معي» waits for each clip to end before the next, and alone earns no star (Konan/SPEC S3)', async () => {
    const { ctx, audio, store } = makeCtx();
    const root = mount(renderNumbers(ctx, 3));
    bindNumbers(root, ctx, 3);
    click(root, '[data-action="count-with-me"]');
    await vi.waitFor(() => {
      expect(audio.playedToEnd).toEqual(['audio/numbers/1-name.mp3']);
    });
    // Clip 1 still playing: clip 2 must not have started, no star yet.
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(audio.playedToEnd).toEqual(['audio/numbers/1-name.mp3']);
    expect(store.hasStar('number-3')).toBe(false);
    audio.endClip();
    await vi.waitFor(() => {
      expect(audio.playedToEnd).toEqual([
        'audio/numbers/1-name.mp3',
        'audio/numbers/2-name.mp3',
      ]);
    });
    expect(store.hasStar('number-3')).toBe(false);
    audio.endClip();
    await vi.waitFor(() => {
      expect(audio.playedToEnd).toHaveLength(3);
    });
    expect(store.hasStar('number-3')).toBe(false);
    audio.endClip();
    // Konan vs SPEC S3: «عدّ معي» is a demonstration — it alone earns
    // no star. The star comes when the child taps every item.
    await vi.waitFor(() => {
      expect(root.querySelector('#count-feedback')?.textContent).toContain('دورك');
    });
    expect(store.hasStar('number-3')).toBe(false);
    click(root, '[data-item="0"]');
    click(root, '[data-item="1"]');
    click(root, '[data-item="2"]');
    expect(store.hasStar('number-3')).toBe(true);
    expect(root.textContent).toContain('أكملت العدّ');
  });

  it('choosing another number cancels a running «عدّ معي» with no star', async () => {
    const { ctx, audio, store } = makeCtx();
    const root = mount(renderNumbers(ctx, 3));
    bindNumbers(root, ctx, 3);
    click(root, '[data-action="count-with-me"]');
    await vi.waitFor(() => {
      expect(audio.playedToEnd).toEqual(['audio/numbers/1-name.mp3']);
    });
    // Navigation to another number stops audio (main.ts), settling the
    // loop's wait as 'stopped'; the row tap also bumps the sequence.
    click(root, '[data-number="5"]');
    audio.stop();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(audio.playedToEnd).toEqual(['audio/numbers/1-name.mp3']);
    expect(store.hasStar('number-3')).toBe(false);
  });
});

describe('surah flow (S4, SC4)', () => {
  it('hearing every ayah completes the surah and records a star', () => {
    const { ctx, store, audio } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    let root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    expect(root.querySelector('.ayah-text')?.textContent).toContain('قُلْ');
    for (let i = 0; i < 4; i++) {
      click(root, '[data-action="play"]');
      audio.fireEnded();
      if (i < 3) {
        click(root, '[data-action="next"]');
        player.goTo(i + 1);
        root = mount(renderSurahPlayer(ctx, surah, player));
        bindSurahPlayer(root, ctx, surah, player);
      }
    }
    expect(player.isComplete()).toBe(true);
    expect(store.hasStar('surah-112')).toBe(true);
    expect(root.textContent).toContain('أكملت سورة الإخلاص');
  });

  it('skipping ayahs without hearing them earns nothing (F6)', () => {
    const { ctx, store, audio } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    // Play each ayah but skip before it ends; even racing through all four
    // ayahs must not mark any as heard.
    for (let i = 0; i < 3; i++) {
      click(root, '[data-action="play"]');
      click(root, '[data-action="next"]');
    }
    expect(audio.played).toHaveLength(3);
    expect(player.heardCount()).toBe(0);
    expect(store.hasStar('surah-112')).toBe(false);
  });

  it('autoplay advances to the next ayah when one finishes (F5)', () => {
    const { ctx, audio, router } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="autoplay"]');
    expect(player.isAutoplay()).toBe(true);
    expect(audio.played).toContain('audio/surahs/112001.mp3');
    audio.fireEnded();
    expect(player.heardCount()).toBe(1);
    expect(player.currentIndex()).toBe(1);
    expect(router.navigated).toContain('surah/112/2');
  });

  it('play button toggles: tapping while playing stops it (F5)', async () => {
    const { ctx, audio } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="play"]');
    await vi.waitFor(() => {
      expect(root.querySelector('[data-action="play"]')?.textContent).toContain('إيقاف');
    });
    click(root, '[data-action="play"]');
    expect(audio.stopCalls).toBe(1);
    expect(root.querySelector('[data-action="play"]')?.textContent).toContain('تشغيل الآية');
  });

  it('next/prev move to the new ayah AND play it (spec §8 S4)', async () => {
    const { ctx, audio } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    click(root, '[data-action="next"]');
    expect(player.currentIndex()).toBe(1);
    // The router re-renders at ayah 2; the fresh screen plays it at once.
    const rerendered = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(rerendered, ctx, surah, player);
    await vi.waitFor(() => {
      expect(audio.played).toContain('audio/surahs/112002.mp3');
    });
  });

  it('replaying the surah from the completion panel restarts it (F5)', () => {
    const { ctx, audio, router } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    const root = mount(renderSurahPlayer(ctx, surah, player));
    bindSurahPlayer(root, ctx, surah, player);
    for (let i = 0; i < 4; i++) {
      click(root, '[data-action="play"]');
      audio.fireEnded();
      if (i < 3) {
        click(root, '[data-action="next"]');
        player.goTo(i + 1);
      }
    }
    expect(player.isComplete()).toBe(true);
    expect(root.querySelector('[data-action="replay-surah"]')).not.toBeNull();
    click(root, '[data-action="replay-surah"]');
    expect(player.currentIndex()).toBe(0);
    expect(player.heardCount()).toBe(0);
    expect(router.navigated).toContain('surah/112/1');
  });
});

describe('parents gate (SC6)', () => {
  function enterPin(root: HTMLElement, pin: string): void {
    for (const ch of pin) click(root, `[data-key="${ch}"]`);
    click(root, '[data-key="ok"]');
  }

  it('wrong PIN stays on the gate with an error; right PIN opens parents', () => {
    const { ctx, router } = makeCtx();
    ctx.gate.setPin('2468');
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    enterPin(root, '0000');
    expect(root.textContent).toContain('رمز خاطئ');
    expect(router.navigated).toEqual([]);
    enterPin(root, '2468');
    expect(router.navigated).toEqual(['parents']);
  });

  it('first entry sets the PIN up (setup mode)', () => {
    const { ctx, router } = makeCtx();
    expect(ctx.gate.needsSetup()).toBe(true);
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    expect(root.textContent).toContain('إعداد قسم الأهل');
    enterPin(root, '1357');
    expect(ctx.gate.verify('1357')).toBe(true);
    expect(router.navigated).toEqual(['parents']);
  });

  it('forgotten PIN: correct answer authorizes a new PIN, old PIN stands until it is set (F2, Konan 2026-12-20)', () => {
    const { ctx, router, store } = makeCtx();
    ctx.gate.setPin('2468');
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    click(root, '[data-action="forgot"]');
    const q = root.querySelector('#reset-area h2')?.textContent ?? '';
    const m = q.match(/(\d+) × (\d+)/);
    expect(m, `expected a multiplication question, got: ${q}`).not.toBeNull();
    const answer = String(Number(m![1]) * Number(m![2]));
    for (const ch of answer) click(root, `[data-key="${ch}"]`);
    click(root, '[data-key="ok"]');
    // The old PIN still stands (leaving now cannot open setup);
    // the gate is in set-a-new-PIN state for this session only.
    expect(ctx.gate.needsSetup()).toBe(false);
    expect(store.getPinHash()).not.toBeNull();
    expect(root.textContent).toContain('اختر رمزاً جديداً');
    enterPin(root, '1357');
    expect(ctx.gate.verify('1357')).toBe(true);
    expect(ctx.gate.verify('2468')).toBe(false);
    expect(router.navigated).toEqual(['parents']);
  });

  it('forgotten PIN: a wrong answer keeps the old PIN standing (F2)', () => {
    const { ctx, router } = makeCtx();
    ctx.gate.setPin('2468');
    const root = mount(renderParentsGate(ctx));
    bindParentsGate(root, ctx);
    click(root, '[data-action="forgot"]');
    const q = root.querySelector('#reset-area h2')?.textContent ?? '';
    const m = q.match(/(\d+) × (\d+)/);
    expect(m).not.toBeNull();
    const wrong = String(Number(m![1]) * Number(m![2]) + 1);
    for (const ch of wrong) click(root, `[data-key="${ch}"]`);
    click(root, '[data-key="ok"]');
    expect(root.textContent).toContain('إجابة خاطئة');
    expect(ctx.gate.verify('2468')).toBe(true);
    expect(router.navigated).toEqual([]);
  });
});

describe('age split (F7 / A2)', () => {
  it('3–5: letter detail hides the written word; 5–7 shows it', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderLetterDetail(ctx, LETTERS[0]));
    expect(root.querySelector('.big-letter')).not.toBeNull();
    expect(root.querySelector('.big-word')).toBeNull();
    ctx.store.setAgeGroup('5-7');
    root = mount(renderLetterDetail(ctx, LETTERS[0]));
    expect(root.querySelector('.big-word')?.textContent).toContain('أسد');
  });

  it('3–5: surah player hides the ayah text; 5–7 shows it with tracking', () => {
    const { ctx } = makeCtx();
    const surah = SURAHS.find((s) => s.number === 112)!;
    const player = new SurahPlayer(surah);
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderSurahPlayer(ctx, surah, player));
    expect(root.querySelector('.ayah-text')).toBeNull();
    expect(root.textContent).toContain('استمع وردّد');
    ctx.store.setAgeGroup('5-7');
    root = mount(renderSurahPlayer(ctx, surah, player));
    expect(root.querySelector('.ayah-text')?.textContent).toContain('قُلْ');
    expect(root.textContent).toContain('اقرأ معي');
  });

  it('3–5: numbers heading shows the numeral only; 5–7 shows the name', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderNumbers(ctx, 5));
    expect(root.querySelector('h2')?.textContent).not.toContain('خمسة');
    expect(root.querySelector('h2')?.textContent).toContain('5');
    ctx.store.setAgeGroup('5-7');
    root = mount(renderNumbers(ctx, 5));
    expect(root.querySelector('h2')?.textContent).toContain('خمسة');
  });

  it('3–5: matching game hides the written word in the question and on the options; 5–7 shows them (N1)', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderLetterDetail(ctx, LETTERS[0]));
    bindLetterDetail(root, ctx, LETTERS[0]);
    click(root, '[data-action="start-game"]');
    expect(root.querySelector('.opt-word')).toBeNull();
    expect(root.querySelector('#game-area h2')?.textContent).not.toContain('أسد');
    expect(root.querySelectorAll('.game-option img')).not.toHaveLength(0);
    ctx.store.setAgeGroup('5-7');
    root = mount(renderLetterDetail(ctx, LETTERS[0]));
    bindLetterDetail(root, ctx, LETTERS[0]);
    click(root, '[data-action="start-game"]');
    expect(root.querySelector('#game-area h2')?.textContent).toContain('أسد');
    expect(root.querySelectorAll('.opt-word').length).toBeGreaterThan(0);
  });

  it('3–5: colors/animals cards hide the written label (picture only); 5–7 shows it (N1)', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderColorsAnimals(ctx, 'colors'));
    expect(root.querySelector('.label')).toBeNull();
    expect(root.querySelectorAll('.color-swatch')).not.toHaveLength(0);
    root = mount(renderColorsAnimals(ctx, 'animals'));
    expect(root.querySelector('.label')).toBeNull();
    expect(root.querySelectorAll('.animal-img')).not.toHaveLength(0);
    ctx.store.setAgeGroup('5-7');
    root = mount(renderColorsAnimals(ctx, 'colors'));
    expect(root.querySelectorAll('.label').length).toBeGreaterThan(0);
    expect(root.querySelector('.label')?.textContent).toContain('أحمر');
    root = mount(renderColorsAnimals(ctx, 'animals'));
    expect(root.querySelectorAll('.label').length).toBeGreaterThan(0);
  });

  it('3–5: numbers hint hides the written count word; 5–7 shows it (N1)', () => {
    const { ctx } = makeCtx();
    ctx.store.setAgeGroup('3-5');
    let root = mount(renderNumbers(ctx, 3));
    expect(root.querySelector('.hint')?.textContent).not.toContain('تفاحة');
    ctx.store.setAgeGroup('5-7');
    root = mount(renderNumbers(ctx, 3));
    expect(root.querySelector('.hint')?.textContent).toContain('تفاحة');
  });
});

describe('stars screen (S6, SC5)', () => {
  it('0 stars shows the empty state; completed lessons show counts', () => {
    const { ctx, store } = makeCtx();
    let root = mount(renderStars(ctx));
    expect(root.textContent).toContain('لم تجمع نجوماً بعد');
    store.completeLesson('letter-alif');
    store.completeLesson('number-3');
    root = mount(renderStars(ctx));
    bindStars(root, ctx);
    expect(root.textContent).toContain('1 / 28');
    expect(root.textContent).toContain('1 / 10');
  });
});

describe('timer lock at the router (SC7)', () => {
  it('a locked timer blocks lesson routes but not home', () => {
    const store = new ProgressStore(new MemoryBackend());
    store.setTimeLimit(30);
    // Fixed noon: recordSession splits across midnight, so a real clock
    // in the first 30 minutes of the day would not reach the limit.
    const timer = new PlayTimer(store, () => new Date(2026, 0, 15, 12, 0, 0));
    timer.recordSession(30);
    expect(timer.isLocked()).toBe(true);
    let lockedCalls = 0;
    const router = new Router(timer, () => {
      lockedCalls++;
    });
    const entered: string[] = [];
    router.register('home', () => entered.push('home'));
    router.register('letters', () => entered.push('letters'));
    router.navigate('letters');
    expect(lockedCalls).toBe(1);
    expect(entered).toEqual([]);
    router.navigate('home');
    router.handle(window.location.hash);
    expect(entered).toEqual(['home']);
  });

  it('locks mid-lesson without any navigation, and stops counting on S8 (F3/F16)', () => {
    vi.useFakeTimers();
    try {
      const store = new ProgressStore(new MemoryBackend());
      store.setTimeLimit(1); // 1 minute
      const timer = new PlayTimer(store);
      let lockedCalls = 0;
      const router = new Router(timer, () => {
        lockedCalls++;
        router.setCurrent('time-up');
      });
      const entered: string[] = [];
      router.register('home', () => entered.push('home'));
      router.register('letters', () => entered.push('letters'));
      router.register('time-up', () => entered.push('time-up'));
      router.startWatch(15000);
      router.handle('#/letters');
      expect(router.current()).toBe('letters');
      expect(timer.secondsPlayedToday()).toBe(0);
      vi.advanceTimersByTime(45000);
      expect(lockedCalls).toBe(0);
      expect(timer.secondsPlayedToday()).toBe(45);
      vi.advanceTimersByTime(15000);
      expect(lockedCalls).toBe(1);
      expect(router.current()).toBe('time-up');
      // While S8 is shown, no more lesson time accrues and no re-lock fires.
      vi.advanceTimersByTime(60000);
      expect(timer.secondsPlayedToday()).toBe(60);
      expect(lockedCalls).toBe(1);
      router.stopWatch();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('no network (SC8) and no banned SDKs (SC11)', () => {
  it('no rendered screen contains an external URL or a fetch call', () => {
    const { ctx } = makeCtx();
    const screens = [
      renderHome(ctx),
      renderLetters(ctx),
      renderLetterDetail(ctx, LETTERS[0]),
      renderNumbers(ctx, 3),
      renderColorsAnimals(ctx, 'colors'),
      renderColorsAnimals(ctx, 'animals'),
      renderStars(ctx),
    ];
    for (const html of screens) {
      expect(html).not.toMatch(/https?:\/\//);
      expect(html).not.toContain('fetch(');
    }
  });

  it('package.json has no cloud, ads, analytics or tracking dependency', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf-8')) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const all = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)];
    for (const name of all) {
      expect(name).not.toMatch(/firebase|supabase|admob|ads|analytics|tracking|amplitude|mixpanel|sentry/i);
    }
  });

  it('index.html and the built entry make zero network requests by construction', () => {
    const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf-8');
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).toContain("connect-src 'none'");
  });
});

describe('UI gate (F8/F9/F14)', () => {
  it('primary/teal buttons use dark ink text and the back button is 64px (F8/F9)', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src/styles.css'), 'utf-8');
    expect(css).toMatch(/\.btn\.primary\s*\{[^}]*color:\s*var\(--ink\)/);
    expect(css).toMatch(/\.btn\.teal\s*\{[^}]*color:\s*var\(--ink\)/);
    expect(css).toMatch(/\.back-btn\s*\{[^}]*min-height:\s*64px/);
  });

  it('no inline style attributes remain in src; CSP drops unsafe-inline (F14)', () => {
    const srcDir = join(__dirname, '..', '..', 'src');
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (entry.name.endsWith('.ts')) files.push(p);
      }
    };
    walk(srcDir);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(readFileSync(f, 'utf-8'), f).not.toMatch(/style="/);
    }
    const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf-8');
    expect(html).not.toContain('unsafe-inline');
    expect(html).toContain("style-src 'self'");
  });
});

afterEach(() => {
  document.body.innerHTML = '';
  window.location.hash = '';
});
