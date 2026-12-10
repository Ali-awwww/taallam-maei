// Shared app context + UI helpers. No screen logic here.
import type { AudioEngine, SoundFX } from '../services/audio';
import type { ParentGate } from '../services/parent-gate';
import type { ProgressStore } from '../services/progress';
import type { PlayTimer } from '../services/timer';
import type { Router } from '../router';

export interface AppContext {
  store: ProgressStore;
  audio: AudioEngine;
  sfx: SoundFX;
  timer: PlayTimer;
  gate: ParentGate;
  router: Router;
}

export function starBarHtml(store: ProgressStore): string {
  const total = store.totalStars();
  return `<div class="star-bar"><span>تعلّم معي</span><span class="stars"><span class="star">★</span> ${total} ${total === 1 ? 'نجمة' : 'نجوم'}</span></div>`;
}

export function backButtonHtml(): string {
  return `<button class="btn small back-btn" data-action="back">→ رجوع</button>`;
}

/**
 * Binds a play button: plays the sound, clicks the UI sound first, and on a
 * missing file turns the button into «الصوت غير متوفر» (spec §9).
 */
export function bindPlayButton(
  root: HTMLElement,
  selector: string,
  audio: AudioEngine,
  sfx: SoundFX,
  path: string,
): void {
  const btn = root.querySelector<HTMLButtonElement>(selector);
  if (!btn) return;
  if (audio.isMissing(path)) markUnavailable(btn);
  btn.addEventListener('click', async () => {
    sfx.click();
    const result = await audio.play(path);
    if (result === 'missing') markUnavailable(btn);
  });
}

export function markUnavailable(btn: HTMLButtonElement): void {
  btn.classList.add('unavailable');
  btn.dataset.originalText ??= btn.textContent ?? '';
  btn.textContent = 'الصوت غير متوفر';
}

export function bindBack(root: HTMLElement, router: Router): void {
  const btn = root.querySelector('[data-action="back"]');
  btn?.addEventListener('click', () => router.back());
}
