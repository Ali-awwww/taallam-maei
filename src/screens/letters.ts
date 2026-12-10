// S1 — Letters list. A completed letter carries a small gold star.
import { LETTERS } from '../content/letters';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

export function renderLetters(ctx: AppContext): string {
  const tiles = LETTERS.map((l) => {
    const done = ctx.store.hasStar(`letter-${l.id}`);
    return `<button class="big-card letter-tile" data-letter="${l.id}">${done ? '<span class="mini-star">★</span>' : ''}${l.letter}</button>`;
  }).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>الحروف</h1>
    <p class="hint">المس حرفاً لتتعلّمه وتلعب لعبته</p>
    <div class="letter-grid">${tiles}</div>
    <div class="footer-space"></div>
  `;
}

export function bindLetters(root: HTMLElement, ctx: AppContext): void {
  bindBack(root, ctx.router);
  root.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.router.navigate(`letter/${btn.dataset.letter ?? ''}`);
    });
  });
}
