// S0 — Home. One tap per section (spec §8 S0), plus «أكمل من حيث وقفت»
// (Konan feature 2026-12-19): one tap from home to the first unfinished
// lesson, so the child never hunts through 28 letter tiles for the next
// star. Section order is the home order: letters, then numbers, then
// surahs. When everything is complete the button becomes a congratulation.
import { LETTERS } from '../content/letters';
import { SURAHS } from '../content/surahs';
import type { AppContext } from '../components/ui';
import { starBarHtml, starWord } from '../components/ui';

interface ContinueTarget {
  route: string;
  label: string;
}

export function nextUnfinishedLesson(ctx: AppContext): ContinueTarget | null {
  for (const letter of LETTERS) {
    if (!ctx.store.hasStar(`letter-${letter.id}`)) {
      return { route: `letter/${letter.id}`, label: `حرف ${letter.letter}` };
    }
  }
  for (let n = 1; n <= 10; n++) {
    if (!ctx.store.hasStar(`number-${n}`)) {
      return { route: `numbers/${n}`, label: `الرقم ${n}` };
    }
  }
  for (const surah of SURAHS) {
    if (!ctx.store.hasStar(`surah-${surah.number}`)) {
      return { route: `surah/${surah.number}/1`, label: `سورة ${surah.name}` };
    }
  }
  return null;
}

export function renderHome(ctx: AppContext): string {
  const stars = ctx.store.totalStars();
  const next = nextUnfinishedLesson(ctx);
  const continueHtml = next
    ? `<button class="btn primary continue-btn" data-action="continue" data-go="${next.route}">▶ أكمل من حيث وقفت — ${next.label}</button>`
    : '<p class="hint">🎉 أحسنت! أكملت كل الدروس وجمعت كل النجوم!</p>';
  return `
    ${starBarHtml(ctx.store)}
    <img class="guide-img" src="art/guide.svg" alt="المرشد" />
    <h1>تعلّم معي</h1>
    ${stars === 0 ? `<p class="hint">0 ${starWord(0)} — ابدأ أول درس! 👇</p>` : `<p class="hint">أحسنت! جمعت ${stars} ${starWord(stars)} — واصل التعلّم!</p>`}
    ${continueHtml}
    <div class="card-grid">
      <button class="big-card" data-go="letters"><span class="emoji">🔤</span><span class="label">الحروف</span><span class="sub">٢٨ حرفاً مع لعبة</span></button>
      <button class="big-card" data-go="numbers"><span class="emoji">🔢</span><span class="label">الأرقام</span><span class="sub">من ١ إلى ١٠</span></button>
      <button class="big-card" data-go="surahs"><span class="emoji">📖</span><span class="label">السور القصيرة</span><span class="sub">٥ سور مع التلاوة</span></button>
      <button class="big-card" data-go="colors"><span class="emoji">🎨</span><span class="label">الألوان والحيوانات</span><span class="sub">المس واسمَع</span></button>
      <button class="big-card" data-go="stars"><span class="emoji">⭐</span><span class="label">النجوم</span><span class="sub">${stars} ${starWord(stars)}</span></button>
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
