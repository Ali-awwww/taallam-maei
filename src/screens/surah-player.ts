// S4 player — ayah by ayah (spec §8 S4, SC4).
// An ayah counts as heard ONLY when its recitation finishes (ended event).
// Moving on early never marks it (F6). Autoplay (F5) advances and plays
// the next ayah on end, and stops at the end of the surah.
// Age split (spec A2, F7): 3–5 hears and repeats only — no verse text is
// shown; 5–7 reads and follows the current ayah.
import { SURAHS, SURAH_SOURCE_NOTE } from '../content/surahs';
import type { SurahItem } from '../content/types';
import { SurahPlayer } from '../game/surah-player';
import type { AppContext } from '../components/ui';
import { backButtonHtml, bindBack, refreshStarBar, starBarHtml } from '../components/ui';

export function renderSurahPlayer(ctx: AppContext, surah: SurahItem, player: SurahPlayer): string {
  const ayah = player.currentAyah();
  const young = ctx.store.getAgeGroup() === '3-5';
  const ageHint = young ? 'استمع وردّد بعد الشيخ 🎧' : 'اقرأ معي وتتبّع الآية 👆';
  const dots = surah.ayahs
    .map((_a, i) => `<span class="dot ${player.isHeard(i) ? 'done' : ''} ${i === player.currentIndex() ? 'now' : ''}"></span>`)
    .join('');
  return `
    ${starBarHtml(ctx.store)}
    ${backButtonHtml()}
    <h1>سورة ${surah.name}</h1>
    <p class="hint">${ageHint}</p>
    <div class="progress-dots">${dots}</div>
    ${young ? '' : `<div class="ayah-text">${ayah.text}</div><p class="hint">الآية ${ayah.number} من ${surah.ayahs.length}</p>`}
    ${young ? `<p class="hint">الآية ${ayah.number} من ${surah.ayahs.length} — استمع جيداً ثم ردّد</p>` : ''}
    <div class="stack-col">
      <button class="btn primary" data-action="play">▶ تشغيل الآية</button>
      <button class="btn" data-action="replay">↻ أعد الآية</button>
      <button class="btn ${player.isAutoplay() ? 'active' : ''}" data-action="autoplay">${player.isAutoplay() ? '⏸ إيقاف التشغيل التلقائي' : '▶ تشغيل تلقائي'}</button>
      <div class="row-flex">
        <button class="btn" data-action="prev" ${player.currentIndex() === 0 ? 'disabled' : ''}>الآية السابقة</button>
        <button class="btn" data-action="next" ${player.currentIndex() >= surah.ayahs.length - 1 ? 'disabled' : ''}>الآية التالية</button>
      </div>
    </div>
    <div class="feedback" id="surah-feedback"></div>
    <div id="surah-complete"></div>
    <p class="source-note">${SURAH_SOURCE_NOTE}</p>
    <div class="footer-space"></div>
  `;
}

export function bindSurahPlayer(
  root: HTMLElement,
  ctx: AppContext,
  surah: SurahItem,
  player: SurahPlayer,
): void {
  bindBack(root, ctx.router);
  let playing = false;
  // Konan 2026-12-16: a double tap while playback is starting must not
  // let the first (stopped) call's stale result overwrite the second
  // call's state. Every play/stop bumps the generation; only the newest
  // generation may write playing/feedback.
  let playGeneration = 0;

  const playBtn = root.querySelector<HTMLButtonElement>('[data-action="play"]');
  const autoplayBtn = root.querySelector<HTMLButtonElement>('[data-action="autoplay"]');

  const setPlayLabel = (): void => {
    if (playBtn) playBtn.textContent = playing ? '⏸ إيقاف' : '▶ تشغيل الآية';
  };

  const setAutoplayLabel = (): void => {
    if (!autoplayBtn) return;
    autoplayBtn.textContent = player.isAutoplay() ? '⏸ إيقاف التشغيل التلقائي' : '▶ تشغيل تلقائي';
    autoplayBtn.classList.toggle('active', player.isAutoplay());
  };

  const markHeardAndMaybeComplete = (): void => {
    player.markHeard(player.currentIndex());
    // Konan 2026-12-19: dots were drawn once at render, so without
    // autoplay the finished ayah's dot stayed not-done until the child
    // left and returned. Repaint every dot from the player state now.
    root.querySelectorAll<HTMLElement>('.progress-dots .dot').forEach((dot, i) => {
      dot.classList.toggle('done', player.isHeard(i));
      dot.classList.toggle('now', i === player.currentIndex());
    });
    if (!player.isComplete()) return;
    const newly = ctx.store.completeLesson(`surah-${surah.number}`);
    refreshStarBar(root, ctx.store);
    ctx.sfx.success();
    const area = root.querySelector<HTMLElement>('#surah-complete');
    if (area) {
      area.innerHTML = `
        <div class="big-star">⭐</div>
        <h2>أحسنت! أكملت سورة ${surah.name}</h2>
        <p class="hint">${newly ? 'نجمة جديدة في رصيدك!' : 'نجمة هذه السورة في رصيدك'}</p>
        <div class="stack-col">
          <button class="btn primary" data-action="replay-surah">↻ أعد السورة</button>
          <button class="btn" data-action="another">سورة أخرى ←</button>
        </div>
      `;
      area.querySelector('[data-action="another"]')?.addEventListener('click', () => {
        ctx.sfx.click();
        ctx.router.navigate('surahs');
      });
      area.querySelector('[data-action="replay-surah"]')?.addEventListener('click', () => {
        ctx.sfx.click();
        player.reset();
        ctx.router.navigate(`surah/${surah.number}/1`);
      });
    }
  };

  ctx.audio.onEnded = () => {
    playGeneration++;
    playing = false;
    setPlayLabel();
    // Heard ONLY on a finished play-through (F6) — never on navigation.
    markHeardAndMaybeComplete();
    // Konan: advance whenever a next ayah exists — gating on
    // !isComplete() stopped autoplay for a child re-listening to a
    // surah already heard in full, or completed out of order.
    if (player.isAutoplay() && player.next()) {
      ctx.router.navigate(`surah/${surah.number}/${player.currentIndex() + 1}`);
    }
  };

  const playCurrent = async (): Promise<void> => {
    ctx.sfx.click();
    const generation = ++playGeneration;
    // Starting state is set at once: a second tap now sees "playing"
    // and stops instead of starting a competing play.
    playing = true;
    setPlayLabel();
    const ayah = player.currentAyah();
    const result = await ctx.audio.play(ayah.audio);
    if (generation !== playGeneration) return; // superseded — stale result
    const feedback = root.querySelector<HTMLElement>('#surah-feedback');
    if (result === 'ok') {
      playing = true;
      setPlayLabel();
      if (feedback) feedback.textContent = '';
    } else {
      playing = false;
      setPlayLabel();
      if (feedback) {
        feedback.textContent = 'الصوت غير متوفر';
        feedback.className = 'feedback try';
      }
    }
  };

  // Play/stop toggle (F5): tapping play while an ayah plays stops it.
  playBtn?.addEventListener('click', () => {
    if (playing) {
      playGeneration++;
      ctx.audio.stop();
      playing = false;
      setPlayLabel();
      return;
    }
    void playCurrent();
  });
  root.querySelector('[data-action="replay"]')?.addEventListener('click', () => void playCurrent());

  autoplayBtn?.addEventListener('click', () => {
    ctx.sfx.click();
    player.setAutoplay(!player.isAutoplay());
    setAutoplayLabel();
    if (player.isAutoplay() && !playing) void playCurrent();
  });

  root.querySelector('[data-action="next"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    if (player.next()) {
      playGeneration++;
      playing = false;
      setPlayLabel();
      player.setPlayOnMount();
      ctx.router.navigate(`surah/${surah.number}/${player.currentIndex() + 1}`);
    }
  });

  root.querySelector('[data-action="prev"]')?.addEventListener('click', () => {
    ctx.sfx.click();
    if (player.prev()) {
      playGeneration++;
      playing = false;
      setPlayLabel();
      player.setPlayOnMount();
      ctx.router.navigate(`surah/${surah.number}/${player.currentIndex() + 1}`);
    }
  });

  // Autoplay carries across ayah screens, and next/prev play the new ayah
  // at once (spec §8 S4): start the current ayah on mount when asked.
  if (player.isAutoplay() || player.consumePlayOnMount()) void playCurrent();
}

export function findSurah(number: number): SurahItem | undefined {
  return SURAHS.find((s) => s.number === number);
}
