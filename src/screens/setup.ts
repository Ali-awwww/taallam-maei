// First-run setup (spec Q3): parents pick the age group once.
// 3–5: listening, repeating, pictures, simple games, no reading.
// 5–7: reading, following the ayah, short memorisation.
import type { AppContext } from '../components/ui';

export function renderSetup(): string {
  return `
    <h1>أهلاً بك في «تعلّم معي»</h1>
    <p class="hint">يختار الأهل الفئة العمرية للطفل (يمكن تغييرها لاحقاً من قسم الأهل)</p>
    <div class="stack-col-lg">
      <button class="btn teal" data-age="3-5">👶 من ٣ إلى ٥ سنوات<br /><span class="btn-sub">استماع وترديد وصور وألعاب بسيطة</span></button>
      <button class="btn primary" data-age="5-7">🧒 من ٥ إلى ٧ سنوات<br /><span class="btn-sub">قراءة وتتبّع الآية وحفظ قصير</span></button>
    </div>
  `;
}

export function bindSetup(root: HTMLElement, ctx: AppContext): void {
  root.querySelectorAll<HTMLButtonElement>('[data-age]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.store.setAgeGroup(btn.dataset.age as '3-5' | '5-7');
      // Replace the setup history entry with home: Android back from
      // home must not return to setup (the route guard is the backstop).
      window.history.replaceState(null, '', '#/home');
      ctx.router.handle('#/home');
    });
  });
}
