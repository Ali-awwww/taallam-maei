// S6 — Stars (spec §8 S6).
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

const SECTIONS: Array<{ prefix: string; label: string; total: number; go: string }> = [
  { prefix: 'letter-', label: 'الحروف', total: 28, go: 'letters' },
  { prefix: 'number-', label: 'الأرقام', total: 10, go: 'numbers' },
  { prefix: 'surah-', label: 'السور', total: 5, go: 'surahs' },
];

export function renderStars(ctx: AppContext): string {
  const total = ctx.store.totalStars();
  const rows = SECTIONS.map((s) => {
    const n = ctx.store.starsFor(s.prefix);
    return `<button class="big-card" data-go="${s.go}">
      <span class="label">${s.label}</span>
      <span class="sub">${n} / ${s.total} ${n === 1 ? 'نجمة' : 'نجوم'}</span>
      <span class="mini-star">${n > 0 ? '★'.repeat(Math.min(n, 5)) : '☆'}</span>
    </button>`;
  }).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <img class="guide-img" src="art/guide.svg" alt="المرشد" />
    <h1>نجومي</h1>
    <div class="stat-big">⭐ ${total}</div>
    ${total === 0 ? '<p class="hint">لم تجمع نجوماً بعد — ابدأ أول درس!</p><button class="btn primary" data-go="letters">ابدأ بالحروف ←</button>' : '<p class="hint">أحسنت! واصل جمع النجوم كل يوم</p>'}
    <div class="card-grid">${rows}</div>
    <div class="footer-space"></div>
  `;
}

export function bindStars(root: HTMLElement, ctx: AppContext): void {
  bindBack(root, ctx.router);
  root.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.router.navigate(btn.dataset.go ?? 'home');
    });
  });
}
