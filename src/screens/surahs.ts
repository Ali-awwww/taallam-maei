// S4 — Surahs list (spec §8 S4).
import { SURAHS, SURAH_SOURCE_NOTE } from '../content/surahs';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

export function renderSurahs(ctx: AppContext): string {
  const cards = SURAHS.map((s) => {
    const done = ctx.store.hasStar(`surah-${s.number}`);
    return `<button class="big-card" data-surah="${s.number}">
      <span class="label">سورة ${s.name}</span>
      <span class="sub">${s.ayahs.length} آيات ${done ? '⭐' : ''}</span>
    </button>`;
  }).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>السور القصيرة</h1>
    <p class="hint">استمع للسورة آية آية وردّد بعدها</p>
    <div class="card-grid">${cards}</div>
    <p class="source-note">${SURAH_SOURCE_NOTE}</p>
    <div class="footer-space"></div>
  `;
}

export function bindSurahs(root: HTMLElement, ctx: AppContext): void {
  bindBack(root, ctx.router);
  root.querySelectorAll<HTMLButtonElement>('[data-surah]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.router.navigate(`surah/${btn.dataset.surah ?? ''}`);
    });
  });
}
