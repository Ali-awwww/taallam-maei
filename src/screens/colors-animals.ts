// S5 — Colors & animals (spec §8 S5). Two tabs; tap a card to hear its
// name (voice audio pending — missing files degrade to «الصوت غير متوفر»).
import { ANIMALS } from '../content/animals';
import { COLORS } from '../content/colors';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

export type ColorsTab = 'colors' | 'animals';

export function renderColorsAnimals(ctx: AppContext, tab: ColorsTab = 'colors'): string {
  // Age split (spec A2, N1): 3–5 taps pictures only — the written label is
  // hidden; 5–7 reads it.
  const young = ctx.store.getAgeGroup() === '3-5';
  const label = (name: string): string => (young ? '' : `<span class="label">${name}</span>`);
  const colorsHtml = COLORS.map(
    // Konan: for 3-5 the written label is hidden, so the card needs an
    // aria-label or a screen reader announces only «زر».
    (c) => `<button class="big-card" data-audio="${c.audio}" data-name="${c.name}" aria-label="${c.name}"><span class="color-swatch swatch-${c.id}"></span>${label(c.name)}</button>`,
  ).join('');
  const animalsHtml = ANIMALS.map(
    (a) => `<button class="big-card" data-audio="${a.audio}" data-name="${a.name}"><img class="picture animal-img" src="${a.image}" alt="${a.name}" />${label(a.name)}</button>`,
  ).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>الألوان والحيوانات</h1>
    <div class="tab-row">
      <button class="btn ${tab === 'colors' ? 'active' : ''}" data-tab="colors">🎨 الألوان</button>
      <button class="btn ${tab === 'animals' ? 'active' : ''}" data-tab="animals">🐾 الحيوانات</button>
    </div>
    <div class="card-grid">${tab === 'colors' ? colorsHtml : animalsHtml}</div>
    <div class="feedback" id="ca-feedback"></div>
    <div class="footer-space"></div>
  `;
}

export function bindColorsAnimals(root: HTMLElement, ctx: AppContext, _tab: ColorsTab = 'colors'): void {
  bindBack(root, ctx.router);
  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      ctx.router.navigate(`colors/${btn.dataset.tab ?? 'colors'}`);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-audio]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      ctx.sfx.click();
      const result = await ctx.audio.play(btn.dataset.audio ?? '');
      const feedback = root.querySelector<HTMLElement>('#ca-feedback');
      if (!feedback) return;
      if (result === 'missing') {
        feedback.textContent = `«${btn.dataset.name ?? ''}» — الصوت غير متوفر`;
        feedback.className = 'feedback try';
      } else {
        feedback.textContent = btn.dataset.name ?? '';
        feedback.className = 'feedback good';
      }
    });
  });
}
