// Daily play-time limit (spec §10, S8). Counts lesson time only, in
// seconds — whole-minute accounting dropped sub-minute sessions entirely.
// The date key makes midnight reset automatic: a new day starts at 0.
import type { ProgressStore } from './progress';

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export class PlayTimer {
  constructor(
    private readonly store: ProgressStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  secondsPlayedToday(): number {
    return this.store.playSeconds(dateKey(this.now()));
  }

  minutesPlayedToday(): number {
    return this.store.playMinutes(dateKey(this.now()));
  }

  remainingMinutes(): number | null {
    const limit = this.store.getTimeLimit();
    if (limit === null) return null;
    return Math.max(0, limit - this.minutesPlayedToday());
  }

  remainingSeconds(): number | null {
    const limit = this.store.getTimeLimit();
    if (limit === null) return null;
    return Math.max(0, limit * 60 - this.secondsPlayedToday());
  }

  isLocked(): boolean {
    const limit = this.store.getTimeLimit();
    if (limit === null) return false;
    return this.secondsPlayedToday() >= limit * 60;
  }

  recordSeconds(seconds: number): void {
    if (seconds <= 0) return;
    this.store.addPlaySeconds(dateKey(this.now()), seconds);
  }

  recordSession(minutes: number): void {
    if (minutes <= 0) return;
    this.recordSeconds(minutes * 60);
  }

  /** Parent entry to S7 clears today's counter (spec S8). */
  unlockByParent(): void {
    this.store.resetDay(dateKey(this.now()));
  }
}
