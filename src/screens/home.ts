// S0 — Home. One tap per section (spec §8 S0).
import type { AppContext } from '../components/ui';
import { starBarHtml } from '../components/ui';

export function renderHome(ctx: AppContext): string {
  const stars = ctx.store.totalStars();
  return `
    ${starBarHtml(ctx.store)}
    <img class="guide-img" src="art/guide.svg" alt="المرشد" />
    <h1>تعلّم معي</h1>
    ${stars === 0 ? '<p class="hint">0 نجوم — ابدأ أول درس! 👇</p>' : `<p class="hint">أحسنت! جمعت ${stars} ${stars === 1 ? 'نجمة' : 'نجوم'} — واصل التعلّم!</p>`}
    <div class="card-grid">
      <button class="big-card" data-go="letters"><span class="emoji">🔤</span><span class="label">الحروف</span><span class="sub">٢٨ حرفاً مع لعبة</span></button>
      <button class="big-card" data-go="numbers"><span class="emoji">🔢</span><span class="label">الأرقام</span><span class="sub">من ١ إلى ١٠</span></button>
      <button class="big-card" data-go="surahs"><span class="emoji">📖</span><span class="label">السور القصيرة</span><span class="sub">٥ سور مع التلاوة</span></button>
      <button class="big-card" data-go="colors"><span class="emoji">🎨</span><span class="label">الألوان والحيوانات</span><span class="sub">المس واسمَع</span></button>
      <button class="big-card" data-go="stars"><span class="emoji">⭐</span><span class="label">النجوم</span><span class="sub">${stars} ${stars === 1 ? 'نجمة' : 'نجوم'}</span></button>
    </div>
    <div class="parents-corner"><button class="btn small" data-go="parents-gate">قسم الأهل</button></div>
    <div class="footer-space"></div>
  `;
}

export function bindHome(root: HTMLElement, ctx: AppContext): void {
  root.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.router.navigate(btn.dataset.go ?? 'home');
    });
  });
}
