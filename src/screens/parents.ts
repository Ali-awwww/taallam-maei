// S7 — Parents section (spec §8 S7): progress numbers, play-time limit,
// age group, clear progress (double confirm). Entry unlocks today's timer.
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

const LIMITS: Array<{ value: number | null; label: string }> = [
  { value: 15, label: '١٥ دقيقة' },
  { value: 30, label: '٣٠ دقيقة' },
  { value: 60, label: '٦٠ دقيقة' },
  { value: null, label: 'بلا حدّ' },
];

export function renderParents(ctx: AppContext): string {
  const limit = ctx.store.getTimeLimit();
  const age = ctx.store.getAgeGroup();
  const limitBtns = LIMITS.map(
    (l) => `<button class="btn small ${String(limit) === String(l.value) ? 'active' : ''}" data-limit="${l.value === null ? 'none' : l.value}">${l.label}</button>`,
  ).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>قسم الأهل</h1>
    <div class="setting-row"><span>النجوم الكلية</span><span>⭐ ${ctx.store.totalStars()}</span></div>
    <div class="setting-row"><span>الحروف</span><span>${ctx.store.starsFor('letter-')} / 28</span></div>
    <div class="setting-row"><span>الأرقام</span><span>${ctx.store.starsFor('number-')} / 10</span></div>
    <div class="setting-row"><span>السور</span><span>${ctx.store.starsFor('surah-')} / 5</span></div>
    <div class="setting-row"><span>لعب اليوم</span><span>${ctx.timer.minutesPlayedToday()} دقيقة</span></div>
    <h2>حدّ وقت اللعب اليومي</h2>
    <div class="choice-row">${limitBtns}</div>
    <h2>الفئة العمرية</h2>
    <div class="choice-row">
      <button class="btn small ${age === '3-5' ? 'active' : ''}" data-age="3-5">٣–٥ سنوات</button>
      <button class="btn small ${age === '5-7' ? 'active' : ''}" data-age="5-7">٥–٧ سنوات</button>
    </div>
    <div class="mt-24">
      <button class="btn" data-action="clear">🗑 مسح التقدّم (النجوم فقط)</button>
    </div>
    <div id="clear-confirm"></div>
    <div class="footer-space"></div>
  `;
}

export function bindParents(root: HTMLElement, ctx: AppContext): void {
  bindBack(root, ctx.router);
  // Entering S7 unlocks today's timer (spec S8).
  ctx.timer.unlockByParent();

  root.querySelectorAll<HTMLButtonElement>('[data-limit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      const v = btn.dataset.limit;
      ctx.store.setTimeLimit(v === 'none' ? null : Number(v));
      ctx.router.refresh();
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-age]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.store.setAgeGroup(btn.dataset.age as '3-5' | '5-7');
      ctx.router.refresh();
    });
  });

  root.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    const area = root.querySelector<HTMLElement>('#clear-confirm');
    if (!area) return;
    area.innerHTML = `
      <div class="setting-row"><span>هل أنت متأكد؟ ستُمسح النجوم فقط.</span></div>
      <div class="choice-row">
        <button class="btn small" data-confirm="yes">نعم، امسح</button>
        <button class="btn small" data-confirm="no">لا</button>
      </div>
    `;
    area.querySelector('[data-confirm="yes"]')?.addEventListener('click', () => {
      ctx.store.clearStars();
      ctx.router.refresh();
    });
    area.querySelector('[data-confirm="no"]')?.addEventListener('click', () => {
      area.innerHTML = '';
    });
  });
}
