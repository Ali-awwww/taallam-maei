// S8 — Time up (spec §8 S8). Lessons stay locked; only parents entry to S7
// unlocks (and the timer resets at midnight automatically).
import type { AppContext } from '../components/ui';
import { starBarHtml } from '../components/ui';

export function renderTimeUp(ctx: AppContext): string {
  return `
    ${starBarHtml(ctx.store)}
    <img class="guide-img" src="art/guide.svg" alt="المرشد" />
    <h1>انتهى وقت اللعب اليوم</h1>
    <p class="time-up-line">أحسنت! عُد غداً 🎉</p>
    <p class="hint">أكملت وقت اللعب المحدد لهذا اليوم. الدروس مقفلة حتى الغد، أو حتى يدخل الأهل قسم الأهل.</p>
    <button class="btn primary" data-action="ok">حسناً</button>
    <div class="footer-space"></div>
  `;
}

export function bindTimeUp(root: HTMLElement, ctx: AppContext): void {
  root.querySelector('[data-action="ok"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    ctx.router.navigate('home');
  });
}
