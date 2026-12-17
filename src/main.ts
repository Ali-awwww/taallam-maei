// Boot + route table. No screen logic here — each screen owns its own.
import { LETTERS } from './content/letters';
import { AudioEngine, SoundFX } from './services/audio';
import { ParentGate } from './services/parent-gate';
import { ProgressStore } from './services/progress';
import { PlayTimer } from './services/timer';
import { PreferencesBackend, type KeyValueBackend } from './services/storage';
import { SurahPlayer } from './game/surah-player';
import { Router } from './router';
import type { AppContext } from './components/ui';
import { bindColorsAnimals, renderColorsAnimals } from './screens/colors-animals';
import { bindHome, renderHome } from './screens/home';
import { bindLetterDetail, cancelLetterGameTimer, renderLetterDetail } from './screens/letter-detail';
import { bindLetters, renderLetters } from './screens/letters';
import { bindNumbers, clearPendingNameAudio, renderNumbers } from './screens/numbers';
import { bindParentsGate, renderParentsGate } from './screens/parents-gate';
import { bindParents, renderParents } from './screens/parents';
import { bindSetup, renderSetup } from './screens/setup';
import { bindStars, renderStars } from './screens/stars';
import { bindSurahPlayer, findSurah, renderSurahPlayer } from './screens/surah-player';
import { bindSurahs, renderSurahs } from './screens/surahs';
import { bindTimeUp, renderTimeUp } from './screens/time-up';

export async function boot(
  root: HTMLElement,
  backend: KeyValueBackend = new PreferencesBackend(),
): Promise<AppContext> {
  // One-time migration source: installs that saved under the old
  // localStorage key (pre-Preferences) adopt their data, then it is deleted.
  const legacy = typeof window !== 'undefined' ? window.localStorage : null;
  const store = new ProgressStore(backend, legacy);
  await store.ready;

  const audio = new AudioEngine();
  const sfx = new SoundFX();
  const timer = new PlayTimer(store);
  const gate = new ParentGate(store);

  // Surah players live for the session so "heard" ayahs survive re-renders.
  const surahPlayers = new Map<number, SurahPlayer>();

  const router = new Router(timer, () => {
    // Locked: show the time-up screen (S8) and stop counting lesson time.
    // QA-1/QA-5: a lesson cut off by the lock must leave no stale audio
    // behind — stop any playing sound, drop the surah onEnded closure,
    // and clear any pending play-on-mount / name audio the aborted
    // navigation left set, so nothing plays or marks heard later.
    audio.stop();
    audio.onEnded = null;
    // Konan 2026-12-16: a pending matching-game timer belongs to the
    // letter screen being locked away — cancel it (awarding any
    // earned star) so it cannot fire on the time-up screen.
    cancelLetterGameTimer();
    surahPlayers.forEach((p) => p.clearPlayOnMount());
    clearPendingNameAudio();
    router.setCurrent('time-up');
    root.innerHTML = renderTimeUp(ctx);
    bindTimeUp(root, ctx);
    window.history.replaceState(null, '', '#/time-up');
  });

  const ctx: AppContext = { store, audio, sfx, timer, gate, router };

  const show = (html: string, bind: () => void): void => {
    // Konan 2026-12-16: leaving a screen cancels its pending
    // matching-game timer (awarding any earned star) before the new
    // screen renders — a stale completion timer must never hide the
    // next screen's «الحرف التالي» button.
    cancelLetterGameTimer();
    audio.stop();
    // QA-1/QA-2: the surah player's onEnded closure belongs to the player
    // screen only. Every navigation clears it FIRST, so a sound ending on
    // any later screen can never mark a surah ayah heard or yank the child
    // back to the surah player. The surah bind re-sets it when (and only
    // when) the player screen itself is shown.
    audio.onEnded = null;
    root.innerHTML = html;
    bind();
    window.scrollTo(0, 0);
  };

  router.register('home', () => show(renderHome(ctx), () => bindHome(root, ctx)));
  router.register('setup', () => {
    // Konan 2026-12-16: once the age group is set, setup is closed —
    // Android back after first setup and a direct #/setup hash both
    // land on home instead of letting the child change the age group
    // without the parents gate. replaceState keeps setup out of history.
    if (store.getAgeGroup() !== null) {
      window.history.replaceState(null, '', '#/home');
      router.handle('#/home');
      return;
    }
    show(renderSetup(), () => bindSetup(root, ctx));
  });
  router.register('letters', () => show(renderLetters(ctx), () => bindLetters(root, ctx)));
  router.register('letter', (params) => {
    const item = LETTERS.find((l) => l.id === params[0]) ?? LETTERS[0];
    show(renderLetterDetail(ctx, item), () => bindLetterDetail(root, ctx, item));
  });
  router.register('numbers', (params) => {
    const selected = Math.min(10, Math.max(1, Number(params[0] ?? 1) || 1));
    show(renderNumbers(ctx, selected), () => bindNumbers(root, ctx, selected));
  });
  router.register('colors', (params) => {
    const tab = params[0] === 'animals' ? 'animals' : 'colors';
    show(renderColorsAnimals(ctx, tab), () => bindColorsAnimals(root, ctx, tab));
  });
  router.register('surahs', () => show(renderSurahs(ctx), () => bindSurahs(root, ctx)));
  router.register('surah', (params) => {
    const surah = findSurah(Number(params[0]));
    if (!surah) {
      router.navigate('surahs');
      return;
    }
    let player = surahPlayers.get(surah.number);
    if (!player) {
      player = new SurahPlayer(surah);
      surahPlayers.set(surah.number, player);
    }
    const ayahIndex = Math.min(surah.ayahs.length, Math.max(1, Number(params[1] ?? 1) || 1)) - 1;
    player.goTo(ayahIndex);
    const p = player;
    show(renderSurahPlayer(ctx, surah, p), () => bindSurahPlayer(root, ctx, surah, p));
  });
  router.register('stars', () => show(renderStars(ctx), () => bindStars(root, ctx)));
  router.register('parents-gate', () => show(renderParentsGate(ctx), () => bindParentsGate(root, ctx)));
  router.register('parents', () => {
    // Parents section only after a PIN verify/setup in this session;
    // a direct #/parents hash bounces to the gate.
    if (!gate.isUnlocked()) {
      window.history.replaceState(null, '', '#/parents-gate');
      router.handle('#/parents-gate');
      return;
    }
    show(renderParents(ctx), () => bindParents(root, ctx));
  });
  router.register('time-up', () => show(renderTimeUp(ctx), () => bindTimeUp(root, ctx)));

  window.addEventListener('hashchange', () => {
    // Leaving the parents section re-locks it. Konan: the destination
    // must be exactly '#/parents' to stay unlocked — startsWith also
    // matched '#/parents-gate', so going back to the gate kept the
    // session open and re-entry needed no PIN.
    if (window.location.hash !== '#/parents') gate.lock();
    router.handle(window.location.hash);
  });
  // Background time must not count as lesson time.
  document.addEventListener('visibilitychange', () => router.handleVisibility(document.hidden));

  // Periodic watch: lock mid-lesson when the daily limit is reached (F3).
  router.startWatch();

  // First run: parents pick the age group before the home screen.
  const first = store.getAgeGroup() === null ? 'setup' : window.location.hash.replace(/^#\/?/, '') || 'home';
  if (first === 'setup') {
    window.history.replaceState(null, '', '#/setup');
    router.handle('#/setup');
  } else {
    router.handle(window.location.hash || '#/home');
  }

  return ctx;
}

const appRoot = document.getElementById('app');
if (appRoot) void boot(appRoot);
