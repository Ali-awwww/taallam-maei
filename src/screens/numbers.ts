// S3 — Numbers (spec §8 S3, SC3). One screen: pick a number, count its
// apples by tapping them; «عُدّ معي» counts aloud in sequence (visual
// highlight + number shown; voice audio is pending — see BUILD report).
import { NUMBERS } from '../content/numbers';
import { CountingSession } from '../game/counting';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, refreshStarBar, starBarHtml } from '../components/ui';

export function renderNumbers(ctx: AppContext, selected = 1): string {
  const item = NUMBERS[selected - 1];
  const done = ctx.store.hasStar(`number-${item.value}`);
  // Age split (spec A2, F7): 3–5 counts pictures by listening — the written
  // number name is hidden (nothing that requires reading); 5–7 reads it.
  const young = ctx.store.getAgeGroup() === '3-5';
  const row = NUMBERS.map(
    (n) => `<button class="btn number-btn ${n.value === selected ? 'active' : ''}" data-number="${n.value}">${n.value}</button>`,
  ).join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>الأرقام</h1>
    <div class="number-row">${row}</div>
    <h2>${item.value}${young ? '' : ` — ${item.name}`} ${done ? '⭐' : ''}</h2>
    <p class="hint">${young ? 'المس كل صورة لتعدّها' : `المس كل ${item.countWord} لتعدّها`}</p>
    <div class="count-area" id="count-area"></div>
    <div class="feedback" id="count-feedback"></div>
    <div class="stack-col">
      <button class="btn primary" data-action="play-name">🔊 استمع لاسم الرقم</button>
      <button class="btn teal" data-action="count-with-me">🔢 عُدّ معي</button>
    </div>
    <div class="footer-space"></div>
  `;
}

// A row tap navigates (re-render) — the re-render stops audio, so the name
// audio for the tapped number is played by the fresh bind, not the handler.
let pendingNameAudio: number | null = null;

/**
 * QA-5: drop a pending name audio whose navigation never consumed it
 * (e.g. the time lock aborted the navigation). Called on the lock path so
 * a later entry to the numbers screen cannot play a stale number's name.
 */
export function clearPendingNameAudio(): void {
  pendingNameAudio = null;
}

export function bindNumbers(root: HTMLElement, ctx: AppContext, selected = 1): void {
  bindBack(root, ctx.router);
  let current = selected;
  let session = new CountingSession(current);
  // «عدّ معي» sequence token: bumped by every other interaction (number
  // row, name button, item tap, a fresh count) so a running count loop
  // abandons itself instead of counting over the child's new action.
  // Leaving the screen also cancels it: navigation calls audio.stop(),
  // which settles the loop's playToEnd() wait with 'stopped'.
  let countSeq = 0;
  // Token of the demo that currently owns the demo-counted highlights.
  // Interruption bumps countSeq but not this, so the interrupted loop
  // still clears its own highlight (Konan: it stayed stuck); only a
  // newer demo replaces the owner and keeps its highlights.
  let demoOwner = 0;

  const drawItems = (): void => {
    const item = NUMBERS[current - 1];
    const area = root.querySelector<HTMLElement>('#count-area');
    if (!area) return;
    area.innerHTML = Array.from({ length: item.value }, (_, i) => {
      const counted = session.isCounted(i);
      return `<button class="count-item ${counted ? 'counted' : ''}" data-item="${i}" aria-label="${item.countWord} ${i + 1}"><img src="${item.image}" alt="${item.countWord}" /></button>`;
    }).join('');
    area.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.sfx.click();
        countSeq++;
        const res = session.tap(Number(btn.dataset.item));
        if (res.counted) {
          btn.classList.add('counted');
          const countText = `${res.count} ${res.count === 1 ? 'واحدة' : ''}`;
          const feedback = root.querySelector<HTMLElement>('#count-feedback');
          if (feedback) feedback.textContent = countText;
          // QA-4 / spec §8 S3 + SC3: touching an item counts it ALOUD —
          // play the number-name clip for this count (the 10 name clips
          // are reused, as «عُدّ معي» does). A missing file degrades to
          // the «الصوت غير متوفر» note; the app never crashes and the
          // count itself still shows. The note only lands if this tap's
          // count is still on screen and the lesson did not just
          // complete (the completion message wins then).
          void (async () => {
            const result = await ctx.audio.play(NUMBERS[res.count - 1].audioName);
            if (result !== 'missing' || res.complete) return;
            const fb = root.querySelector<HTMLElement>('#count-feedback');
            if (fb && fb.textContent === countText) {
              fb.textContent = `${res.count} (الصوت غير متوفر)`;
            }
          })();
        }
        // Konan: only the tap that counts the last item completes the
        // lesson — tapping an already-counted picture afterwards must
        // not replay the success chime/message every time.
        if (res.counted && res.complete) completeLesson();
      });
    });
  };

  const completeLesson = (): void => {
    const newly = ctx.store.completeLesson(`number-${current}`);
    // Konan 2026-12-19: star bar + title star update at once, no
    // leaving-and-returning needed to see the new total.
    refreshStarBar(root, ctx.store);
    const title = root.querySelector<HTMLElement>('h2');
    if (title && !title.textContent?.includes('⭐')) title.textContent = `${title.textContent} ⭐`;
    ctx.sfx.success();
    const feedback = root.querySelector<HTMLElement>('#count-feedback');
    if (feedback) {
      feedback.textContent = newly ? '⭐ أحسنت! أكملت العدّ — نجمة جديدة!' : '⭐ أحسنت! أكملت العدّ';
      feedback.className = 'feedback good';
    }
  };

  root.querySelectorAll<HTMLButtonElement>('[data-number]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.sfx.click();
      countSeq++;
      const tapped = Number(btn.dataset.number);
      // N2: tapping the already-selected number is a router no-op (same
      // route — navigate() returns early), so no re-render ever consumes
      // the pending audio and it would play stale on a later screen.
      // Play it directly instead of leaving it pending.
      if (tapped === current) {
        void playNameAudio(tapped);
        return;
      }
      current = tapped;
      session = new CountingSession(current);
      // F11: a row tap plays the tapped number's name audio (after the
      // navigation re-render, so it is not cut off by it).
      pendingNameAudio = current;
      ctx.router.navigate(`numbers/${current}`);
    });
  });

  // Play one number's name audio (shared by the pending row-tap, the
  // same-number direct play, and the "listen to the name" button).
  async function playNameAudio(n: number): Promise<void> {
    // Konan: capture the feedback line first; a missing clip must not
    // erase a completion/count message that appeared (or was already
    // there) — same guard as the item-tap path.
    const before = root.querySelector<HTMLElement>('#count-feedback')?.textContent ?? '';
    const result = await ctx.audio.play(NUMBERS[n - 1].audioName);
    if (result === 'missing') {
      const feedback = root.querySelector<HTMLElement>('#count-feedback');
      if (feedback && feedback.textContent === before && !before.includes('أكملت العدّ')) {
        feedback.textContent = 'الصوت غير متوفر';
      }
    }
  }

  // Play the pending row-tap name audio (set by the tap before navigation).
  // QA-5: it is only valid for the screen it was tapped for — if this bind
  // is for a different number, the navigation that set it was aborted and
  // the pending audio is stale: drop it, never play a wrong number's name.
  if (pendingNameAudio !== null) {
    const n = pendingNameAudio;
    pendingNameAudio = null;
    if (n === selected) void playNameAudio(n);
  }

  root.querySelector('[data-action="play-name"]')?.addEventListener('click', async () => {
    ctx.sfx.click();
    countSeq++;
    await playNameAudio(current);
  });

  root.querySelector('[data-action="count-with-me"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    // Count aloud in sequence by playing the recorded name clips 1..N
    // (no separate "count" recordings — the 10 name clips are reused).
    // Each clip is awaited to its END (playToEnd): play() resolves at
    // playback start, so awaiting it let every next clip stop the
    // previous one instantly — only the last number was heard.
    // Konan vs SPEC-1.0.0 S3: «عدّ معي» is a demonstration only. It
    // highlights each item (demo-counted) WITHOUT touching the child's
    // counting session and earns NO star by itself; the star comes
    // when the child taps every item. Interruption (leaving the
    // screen, another number, any other tap) settles the wait as
    // 'stopped' / bumps countSeq, and the loop abandons the demo and
    // clears its highlights, leaving the child's own counted items as
    // they were.
    const mine = ++countSeq;
    demoOwner = mine;
    void (async () => {
      const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-item]')];
      const feedback = root.querySelector<HTMLElement>('#count-feedback');
      // رسالة الإكمال تُحفظ وتُستعاد بعد العرض/مقاطعته (كونان
      // 2026-12-21): العرض بعد الإكمال كان يمحوها نهائياً.
      const savedFeedback = session.isComplete() && feedback
        ? { text: feedback.textContent ?? '', className: feedback.className }
        : null;
      const restoreFeedback = (): void => {
        if (savedFeedback && feedback) {
          feedback.textContent = savedFeedback.text;
          feedback.className = savedFeedback.className;
        }
      };
      const clearDemo = (): void => buttons.forEach((b) => b.classList.remove('demo-counted'));
      clearDemo();
      let audioMissing = false;
      for (let i = 0; i < buttons.length; i++) {
        buttons[i].classList.add('demo-counted');
        if (feedback) {
          feedback.textContent = audioMissing ? `${i + 1} (الصوت غير متوفر)` : `${i + 1}`;
          feedback.className = 'feedback';
        }
        const result = await ctx.audio.playToEnd(NUMBERS[i].audioName);
        if (mine !== countSeq || result === 'stopped') {
          // Clear our highlight unless a newer demo owns it now.
          if (demoOwner === mine) clearDemo();
          restoreFeedback();
          return;
        }
        if (result === 'missing' || result === 'error') {
          // No clip to wait for (recordings still pending): pace the
          // visual count so the child still sees it step by step
          // instead of all numbers lighting at once.
          audioMissing = true;
          if (feedback) feedback.textContent = `${i + 1} (الصوت غير متوفر)`;
          await new Promise((resolve) => setTimeout(resolve, 700));
          if (mine !== countSeq) {
            if (demoOwner === mine) clearDemo();
            restoreFeedback();
            return;
          }
        }
      }
      if (mine !== countSeq) return;
      clearDemo();
      restoreFeedback();
      // Hand over to the child: one clear next step, no star yet.
      if (feedback && !session.isComplete()) {
        feedback.textContent = 'الآن دورك — المس كل صورة لتعدّها بنفسك';
        feedback.className = 'feedback';
      }
    })();
  });

  drawItems();
}
