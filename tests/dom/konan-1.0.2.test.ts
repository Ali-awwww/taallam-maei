// Konan defect regression for v1.0.2 (2026-12-16): the matching game's
// completion timer must not hide the NEXT screen's «الحرف التالي» button.
// Completing the game schedules showCompletion 700ms out; tapping the
// still-visible static next-letter button inside that window navigates
// to the next letter, and the stale timer then searched the live root
// for .next-letter-wrap and hid the new screen's button.
import { describe, expect, it, vi } from 'vitest';
import { boot } from '../../src/main';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';

function click(root: HTMLElement, selector: string): void {
  const el = root.querySelector<HTMLElement>(selector);
  expect(el, `expected ${selector}`).not.toBeNull();
  el!.click();
}

describe('matching completion timer vs immediate navigation (Konan 2026-12-16)', () => {
  it('complete then navigate at once: next screen keeps its next-letter button, star kept', async () => {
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
      // Two rounds settled normally.
      for (let round = 0; round < 2; round++) {
        click(root, '[data-option="alif"]');
        vi.advanceTimersByTime(800);
      }
      // Final answer: completion panel is scheduled 700ms out, and the
      // static next-letter button is still visible during that window.
      click(root, '[data-option="alif"]');
      // The child taps it immediately, before the timer fires.
      click(root, '[data-action="next-letter"]');
      ctx.router.handle(window.location.hash);
      expect(window.location.hash).toBe('#/letter/ba');
      // The stale completion timer would fire inside this window.
      vi.advanceTimersByTime(1500);
      const wrap = root.querySelector<HTMLElement>('.next-letter-wrap');
      expect(wrap).not.toBeNull();
      expect(wrap!.style.display).not.toBe('none');
      expect(root.querySelector('[data-action="next-letter"]')).not.toBeNull();
      // No completion panel leaked onto the new screen.
      expect(root.querySelector('.big-star')).toBeNull();
      // The earned star was still awarded on leaving.
      expect(ctx.store.hasStar('letter-alif')).toBe(true);
      expect(ctx.store.totalStars()).toBe(1);
    } finally {
      vi.useRealTimers();
      ctx.router.stopWatch();
    }
  });
});
