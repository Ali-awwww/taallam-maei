// S2 — Letter detail + matching game (spec §8 S2, SC2).
// Flow: listen -> play (3 rounds) -> star -> next letter.
import { LETTERS } from '../content/letters';
import type { LetterItem } from '../content/types';
import { MatchingGame } from '../game/matching';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, bindPlayButton, refreshStarBar, starBarHtml } from '../components/ui';

export function renderLetterDetail(ctx: AppContext, item: LetterItem): string {
  const done = ctx.store.hasStar(`letter-${item.id}`);
  // Age split (spec A2, F7): 3–5 listens, repeats and plays with pictures —
  // the written word is hidden (nothing that requires reading); 5–7 reads it.
  const young = ctx.store.getAgeGroup() === '3-5';
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <div class="big-letter">${item.letter}</div>
    <img class="picture" src="${item.image}" alt="${item.word}" />
    ${young ? '' : `<div class="big-word">${item.word}</div>`}
    <div class="stack-col-lg">
      <button class="btn primary" data-action="play-letter">🔊 استمع للحرف</button>
      <button class="btn teal" data-action="play-word">🔊 استمع للكلمة</button>
      <button class="btn" data-action="start-game">🎮 العب لعبة المطابقة</button>
    </div>
    <div id="game-area">${done ? '<p class="hint">⭐ أكملت هذا الدرس من قبل — العب مجدداً لتثبيته!</p>' : ''}</div>
    <div class="mt-16 next-letter-wrap"><button class="btn" data-action="next-letter">${nextLetterId(item.id) ? 'الحرف التالي ←' : 'عودة إلى الحروف ←'}</button></div>
    <div class="footer-space"></div>
  `;
}

export function bindLetterDetail(root: HTMLElement, ctx: AppContext, item: LetterItem): void {
  bindBack(root, ctx.router);
  bindPlayButton(root, '[data-action="play-letter"]', ctx.audio, ctx.sfx, item.audioLetter);
  bindPlayButton(root, '[data-action="play-word"]', ctx.audio, ctx.sfx, item.audioWord);

  const nextId = nextLetterId(item.id);
  root.querySelector('[data-action="next-letter"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    if (nextId) ctx.router.navigate(`letter/${nextId}`);
    else ctx.router.navigate('letters');
  });

  root.querySelector('[data-action="start-game"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    startGame(root, ctx, item);
  });
}

export function nextLetterId(id: string): string | null {
  const idx = LETTERS.findIndex((l) => l.id === id);
  if (idx < 0 || idx >= LETTERS.length - 1) return null;
  return LETTERS[idx + 1].id;
}

// Konan 2026-12-16: restarting the matching game within the 700ms
// transition window must cancel the previous game's pending redraw /
// completion timer, or the old timer overwrites the new round.
let cancelActiveGameTimer: (() => void) | null = null;

// Konan 2026-12-16: leaving the screen must cancel the pending game
// timer too, not only restarting the game. Otherwise completing the
// game and tapping the still-visible «الحرف التالي» within the 700ms
// window lets the stale showCompletion fire on the NEXT screen and
// hide its next-letter button. Cancelling awards the earned star
// (see cancelActiveGameTimer below), so leaving never drops it.
// main.ts calls this on every navigation / lock.
export function cancelLetterGameTimer(): void {
  cancelActiveGameTimer?.();
  cancelActiveGameTimer = null;
}

function startGame(root: HTMLElement, ctx: AppContext, item: LetterItem): void {
  cancelActiveGameTimer?.();
  cancelActiveGameTimer = null;
  const distractors = LETTERS.filter((l) => l.id !== item.id);
  const game = new MatchingGame(item, distractors);
  const area = root.querySelector<HTMLElement>('#game-area');
  if (!area) return;
  // A previous completion panel hid the static next button; the new game
  // replaces that panel, so the button comes back with it.
  const staticNext = root.querySelector<HTMLElement>('.next-letter-wrap');
  if (staticNext) staticNext.style.display = '';
  // Age split (spec A2, N1): 3–5 plays with pictures only — the written
  // word is hidden from the question and from every option; the target
  // picture is shown above the game area, so «the same picture» is the
  // question. 5–7 reads the word.
  const young = ctx.store.getAgeGroup() === '3-5';

  // QA-3 (revised Konan 2026-12-17): rapid taps are a 3-year-old's normal
  // input. One round transition has exactly one pending timer, and EVERY
  // tap inside that 700ms window is ignored — correct or wrong. The
  // target picture is the same in all three rounds, so counting a repeat
  // correct tap as the next round's answer let a triple-tap complete the
  // whole game and earn the star without rounds 2 and 3 ever being seen.
  // The child answers each round only once it is actually on screen.
  // When the game completes, the star + panel are deferred until the
  // transition settles instead of being awarded synchronously, and taps
  // after completion is pending are ignored.
  // Timer ids are DOM numbers here (window.setTimeout); the Node Timeout
  // overload must not leak in via the test types.
  let redrawTimer: number | null = null;
  let completionPending = false;
  // Konan 2026-12-16 12:56: once the final answer lands, the star is
  // earned even though the completion panel is deferred 700ms. Cancelling
  // the pending timer (restart inside that window) must award the earned
  // star first, never drop it. Awarding is idempotent: exactly once,
  // whichever path reaches it first — the panel or the cancel.
  let completionEarned = false;
  let starAwarded = false;
  let starNewly = false;
  const awardStar = (): boolean => {
    if (!starAwarded) {
      starAwarded = true;
      starNewly = ctx.store.completeLesson(`letter-${item.id}`);
      // الشريط يتحدث لحظة المنح (كونان 2026-12-20): إعادة البدء
      // داخل 700ms كانت تمنح النجمة ويبقى العدد المعروض قديماً
      // لأن التحديث كان في showCompletion الملغاة فقط.
      refreshStarBar(root, ctx.store);
    }
    return starNewly;
  };
  cancelActiveGameTimer = () => {
    if (completionEarned) awardStar();
    if (redrawTimer !== null) {
      clearTimeout(redrawTimer);
      redrawTimer = null;
    }
    completionPending = true; // stale option taps can no longer score
  };

  const showCompletion = (): void => {
    redrawTimer = null;
    const newly = awardStar();
    refreshStarBar(root, ctx.store);
    // Defence in depth (Konan 2026-12-16): if this game's area is no
    // longer on screen, the panel and the button-hiding below belong
    // to a screen the child already left — never touch the live root.
    if (!area.isConnected) return;
    // Hide the static "next letter" button while the completion
    // panel shows its own — no duplicate buttons (F12).
    const staticNext = root.querySelector<HTMLElement>('.next-letter-wrap');
    if (staticNext) staticNext.style.display = 'none';
    area.innerHTML = `
      <div class="big-star">⭐</div>
      <h2>أحسنت! أكملت الدرس</h2>
      <p class="hint">${newly ? 'نجمة جديدة في رصيدك!' : 'نجمة هذا الدرس في رصيدك'}</p>
      <button class="btn primary" data-action="game-next">${nextLetterId(item.id) ? 'الحرف التالي ←' : 'عودة إلى الحروف ←'}</button>
    `;
    area.querySelector('[data-action="game-next"]')?.addEventListener('click', () => {
      ctx.sfx.click();
      const next = nextLetterId(item.id);
      if (next) ctx.router.navigate(`letter/${next}`);
      else ctx.router.navigate('letters');
    });
  };

  const drawRound = (): void => {
    redrawTimer = null;
    const round = game.currentRound();
    area.innerHTML = `
      <h2>${young ? 'أين الصورة نفسها؟' : `أين صورة «${item.word}»؟`}</h2>
      <p class="hint">الجولة ${game.roundIndex + 1} من 3</p>
      <div class="game-options">
        ${round.options.map((o) => `<button class="game-option" data-option="${o.id}"><img src="${o.image}" alt="${o.word}" />${young ? '' : `<span class="opt-word">${o.word}</span>`}</button>`).join('')}
      </div>
      <div class="feedback" id="game-feedback"></div>
    `;
    area.querySelectorAll<HTMLButtonElement>('[data-option]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (completionPending) return;
        // A tap while the next round's redraw is on its way is a tap on
        // the round just answered — ignore it, correct or wrong (see
        // QA-3 above). This also keeps «try again» from flashing over
        // the «correct!» feedback of the answered round.
        if (redrawTimer !== null) return;
        const picked = btn.dataset.option ?? '';
        const res = game.answer(picked);
        const feedback = area.querySelector<HTMLElement>('#game-feedback');
        if (!feedback) return;
        if (res.correct) {
          ctx.sfx.success();
          if (res.gameComplete) {
            // No round redraw can be pending here (taps during the
            // transition window are ignored above), so nothing can fire
            // after the win panel and erase it. The star is awarded when
            // the transition settles, not synchronously with the tap.
            completionPending = true;
            completionEarned = true;
            redrawTimer = window.setTimeout(showCompletion, 700);
          } else {
            feedback.textContent = 'صحيح! 👏';
            feedback.className = 'feedback good';
            redrawTimer = window.setTimeout(drawRound, 700);
          }
        } else {
          feedback.textContent = 'حاول مرة أخرى 🙂';
          feedback.className = 'feedback try';
        }
      });
    });
  };
  drawRound();
}
