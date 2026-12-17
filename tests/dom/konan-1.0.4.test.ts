// Konan defect regression for v1.0.4 (2026-12-17): three rapid taps on
// the SAME correct picture must not complete all three matching rounds.
// The target picture is identical every round, and the click handler used
// to forward correct taps to game.answer() even while the 700ms redraw
// was pending — so a triple-tap inside one transition window advanced
// roundIndex three times, earned the star, and the child never saw
// rounds 2 and 3. Taps during the transition window are now ignored.
import { describe, expect, it, vi } from 'vitest';
import { boot } from '../../src/main';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';

function click(root: HTMLElement, selector: string): void {
  const el = root.querySelector<HTMLElement>(selector);
  expect(el, `expected ${selector}`).not.toBeNull();
  el!.click();
}

describe('matching triple-tap on correct picture (Konan 2026-12-17)', () => {
  it('three rapid correct taps advance exactly one round; star only after real rounds 2 and 3', async () => {
    const backend = new MemoryBackend();
    const seed = new ProgressStore(backend);
    seed.setAgeGroup('5-7');
    await seed.flush();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    window.location.hash = '#/letter/alif';
    const ctx = await boot(root, backend);
    vi.useFakeTimers();
    try {
      click(root, '[data-action="start-game"]');
      expect(root.textContent).toContain('الجولة 1 من 3');
      // Three rapid taps on the correct picture, no timer advance —
      // all inside the first round's 700ms transition window.
      click(root, '[data-option="alif"]');
      click(root, '[data-option="alif"]');
      click(root, '[data-option="alif"]');
      vi.advanceTimersByTime(800);
      // Only round 1 was answered: round 2 is now on screen, the game
      // is not complete, and no star was earned.
      expect(root.textContent).toContain('الجولة 2 من 3');
      expect(root.querySelector('.big-star')).toBeNull();
      expect(ctx.store.hasStar('letter-alif')).toBe(false);
      expect(ctx.store.totalStars()).toBe(0);
      // Completing rounds 2 and 3 normally (one tap each, letting each
      // transition settle) earns the star and shows the panel.
      click(root, '[data-option="alif"]');
      vi.advanceTimersByTime(800);
      expect(root.textContent).toContain('الجولة 3 من 3');
      click(root, '[data-option="alif"]');
      vi.advanceTimersByTime(800);
      expect(root.querySelector('.big-star')).not.toBeNull();
      expect(ctx.store.hasStar('letter-alif')).toBe(true);
      expect(ctx.store.totalStars()).toBe(1);
    } finally {
      vi.useRealTimers();
      ctx.router.stopWatch();
    }
  });

  it('a wrong tap before any correct tap still shows try-again and does not advance', async () => {
    const backend = new MemoryBackend();
    const seed = new ProgressStore(backend);
    seed.setAgeGroup('5-7');
    await seed.flush();
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app')!;
    window.location.hash = '#/letter/alif';
    const ctx = await boot(root, backend);
    vi.useFakeTimers();
    try {
      click(root, '[data-action="start-game"]');
      const wrong = [...root.querySelectorAll<HTMLElement>('[data-option]')].find(
        (el) => el.dataset.option !== 'alif',
      );
      expect(wrong).toBeDefined();
      wrong!.click();
      expect(root.querySelector('#game-feedback')?.textContent).toContain('حاول مرة أخرى');
      vi.advanceTimersByTime(800);
      expect(root.textContent).toContain('الجولة 1 من 3');
      expect(ctx.store.hasStar('letter-alif')).toBe(false);
    } finally {
      vi.useRealTimers();
      ctx.router.stopWatch();
    }
  });
});
