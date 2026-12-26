// Parents gate (spec §8 S7): 4-digit PIN; first entry sets it up;
// forgotten PIN -> hard multiplication question -> old PIN cleared ->
// parent sets a new PIN (F2: the full reset path, end to end).
import { makeResetQuestion, type ResetQuestion } from '../services/parent-gate';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, starBarHtml } from '../components/ui';

export type GateMode = 'pin' | 'reset' | 'set-new';

export function renderParentsGate(ctx: AppContext, mode: GateMode = 'pin'): string {
  // set-new بلا إذن استرجاع ولا غياب رمز = شاشة إدخال عادية.
  if (mode === 'set-new' && !ctx.gate.needsSetup() && !ctx.gate.isResetAuthorized()) mode = 'pin';
  const setup = ctx.gate.needsSetup() || mode === 'set-new';
  const title = mode === 'set-new' ? 'اختر رمزاً جديداً' : setup ? 'إعداد قسم الأهل' : 'قسم الأهل';
  const hint =
    mode === 'set-new'
      ? 'أُجيب السؤال صحيحاً — اختر الآن رمزاً جديداً من ٤ أرقام'
      : setup
        ? 'اختر رمزاً من ٤ أرقام لقسم الأهل (احفظه جيداً)'
        : 'أدخل الرمز المكوّن من ٤ أرقام';
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>${title}</h1>
    <p class="hint">${hint}</p>
    <div class="pin-display" id="pin-display"></div>
    <div class="error-text" id="gate-error"></div>
    <div class="pin-pad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="btn pin-key" data-key="${n}">${n}</button>`).join('')}
      <button class="btn pin-key" data-key="clear">مسح</button>
      <button class="btn pin-key" data-key="0">0</button>
      <button class="btn pin-key" data-key="ok">✓</button>
    </div>
    ${!setup && mode === 'pin' ? '<p class="center-text"><button class="btn small" data-action="forgot">نسيت الرمز؟</button></p>' : ''}
    <div id="reset-area">${mode === 'reset' ? renderResetArea() : ''}</div>
    <div class="footer-space"></div>
  `;
}

function renderResetArea(): string {
  return '<p class="hint">أجب عن السؤال لتغيير الرمز</p>';
}

export function bindParentsGate(root: HTMLElement, ctx: AppContext, mode: GateMode = 'pin'): void {
  if (mode === 'set-new' && !ctx.gate.needsSetup() && !ctx.gate.isResetAuthorized()) mode = 'pin';
  bindBack(root, ctx.router);
  let entry = '';
  let question: ResetQuestion | null = null;
  const display = root.querySelector<HTMLElement>('#pin-display');
  const error = root.querySelector<HTMLElement>('#gate-error');
  const setup = ctx.gate.needsSetup() || mode === 'set-new';

  const draw = (): void => {
    if (display) display.textContent = '•'.repeat(entry.length);
  };

  /** Re-render the gate in place (same route — router.navigate is a no-op here). */
  const rerender = (nextMode: GateMode): void => {
    root.innerHTML = renderParentsGate(ctx, nextMode);
    bindParentsGate(root, ctx, nextMode);
  };

  root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      const key = btn.dataset.key ?? '';
      if (key === 'clear') {
        entry = '';
      } else if (key === 'ok') {
        // Konan: ✓ with an empty/short entry is not a wrong attempt —
        // it must not feed the lockout counters (empty reset answer
        // used to become Number('')=0 and count as wrong).
        if (question ? entry === '' : entry.length < 4) {
          if (error) error.textContent = 'أكمل الأرقام';
          draw();
          return;
        }
        if (question) {
          const answer = Number(entry);
          if (ctx.gate.checkReset(question, answer)) {
            // Correct answer authorizes setting a new PIN in this
            // session only (Konan 2026-12-20): the old PIN is NOT
            // cleared yet, so leaving/restarting cannot open setup.
            rerender('set-new');
            return;
          }
          entry = '';
          if (ctx.gate.isResetLockedOut()) {
            question = null;
            const area = root.querySelector<HTMLElement>('#reset-area');
            if (area) area.innerHTML = '';
            if (error) error.textContent = 'محاولات خاطئة كثيرة — انتظر دقيقة ثم حاول مرة أخرى';
          } else {
            // Rotate to a fresh question after every wrong answer so the
            // same question can never be brute-forced guess by guess.
            question = makeResetQuestion();
            const area = root.querySelector<HTMLElement>('#reset-area');
            if (area) area.innerHTML = `<h2>${question.text}</h2><p class="hint">اكتب الإجابة بالأرقام ثم اضغط ✓</p>`;
            if (error) {
              error.textContent = `إجابة خاطئة — سؤال جديد (تبقّى ${ctx.gate.resetAttemptsLeft()} محاولات)`;
            }
          }
          draw();
          return;
        }
        if (setup) {
          if (ctx.gate.setPin(entry)) ctx.router.navigate('parents');
          // QA-8: a 4-digit entry that setPin refuses is the weak PIN
          // (0000) — say so plainly instead of the 4-digit message.
          else if (/^\d{4}$/.test(entry) && error) error.textContent = 'هذا الرمز سهل التخمين — اختر رمزاً آخر';
          else if (error) error.textContent = 'الرمز يجب أن يكون ٤ أرقام';
          entry = '';
        } else if (ctx.gate.verify(entry)) {
          ctx.router.navigate('parents');
        } else {
          // QA-8: after too many wrong attempts the gate locks briefly.
          if (error) error.textContent = ctx.gate.isLockedOut()
            ? 'محاولات خاطئة كثيرة — انتظر دقيقة ثم حاول مرة أخرى'
            : 'رمز خاطئ — حاول مرة أخرى';
          entry = '';
        }
      } else if (/^\d$/.test(key) && entry.length < 4) {
        // Konan: the PIN is exactly 4 digits (the recovery answer is at
        // most 3), so the pad never accepts a 5th/6th digit.
        entry += key;
      }
      draw();
    });
  });

  root.querySelector('[data-action="forgot"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    if (ctx.gate.isResetLockedOut()) {
      if (error) error.textContent = 'محاولات خاطئة كثيرة — انتظر دقيقة ثم حاول مرة أخرى';
      return;
    }
    question = makeResetQuestion();
    const area = root.querySelector<HTMLElement>('#reset-area');
    if (area) area.innerHTML = `<h2>${question.text}</h2><p class="hint">اكتب الإجابة بالأرقام ثم اضغط ✓</p>`;
    if (error) error.textContent = '';
    entry = '';
    draw();
  });

  draw();
}
