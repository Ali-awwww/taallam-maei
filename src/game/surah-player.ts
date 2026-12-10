// Surah player logic (spec S4 / SC4): navigate ayah by ayah; an ayah counts
// as heard ONLY when its audio plays through to the end (onEnded) — moving
// on early never marks it (F6). Hearing every ayah completes the surah.
// Autoplay (F5) survives re-renders: it lives on the player, not the screen.
import type { SurahItem, Ayah } from '../content/types';

export class SurahPlayer {
  private index = 0;
  private readonly heard = new Set<number>();
  private autoplay = false;
  private playOnMount = false;

  constructor(private readonly surah: SurahItem) {}

  currentAyah(): Ayah {
    return this.surah.ayahs[this.index];
  }

  currentIndex(): number {
    return this.index;
  }

  totalAyahs(): number {
    return this.surah.ayahs.length;
  }

  next(): boolean {
    if (this.index >= this.surah.ayahs.length - 1) return false;
    this.index++;
    return true;
  }

  prev(): boolean {
    if (this.index <= 0) return false;
    this.index--;
    return true;
  }

  goTo(index: number): void {
    if (index < 0 || index >= this.surah.ayahs.length) return;
    this.index = index;
  }

  markHeard(index: number): void {
    if (index >= 0 && index < this.surah.ayahs.length) this.heard.add(index);
  }

  /** QA-6: progress dots show HEARD status, not just position. */
  isHeard(index: number): boolean {
    return this.heard.has(index);
  }

  heardCount(): number {
    return this.heard.size;
  }

  isComplete(): boolean {
    return this.heard.size >= this.surah.ayahs.length;
  }

  isAutoplay(): boolean {
    return this.autoplay;
  }

  setAutoplay(on: boolean): void {
    this.autoplay = on;
  }

  /**
   * One-shot: the next/prev button moves AND plays the new ayah (spec §8
   * S4). Set before navigating; the fresh screen consumes it on mount.
   */
  setPlayOnMount(): void {
    this.playOnMount = true;
  }

  consumePlayOnMount(): boolean {
    const v = this.playOnMount;
    this.playOnMount = false;
    return v;
  }

  /**
   * QA-5: drop a pending play-on-mount whose navigation was aborted (e.g.
   * the time lock cut the next/prev move off). Without this the flag would
   * survive and play an ayah on a later, unrelated entry to the player.
   */
  clearPlayOnMount(): void {
    this.playOnMount = false;
  }

  /** Restart the surah from ayah 1 (replay): heard ayahs are cleared. */
  reset(): void {
    this.index = 0;
    this.heard.clear();
  }
}
