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
    // Konan: a lesson interval crossing midnight must be split across
    // both days, not attributed whole to the new day. The counted
    // interval ends now and starts `seconds` earlier; walk it day by
    // day so each day gets exactly its own share.
    const endMs = this.now().getTime();
    const startMs = endMs - seconds * 1000;
    let cursorMs = startMs;
    // توزيع الثواني الصحيحة بتراكم أرضي (كونان 2026-12-21):
    // تقريب كل مقطع وحده كان يحسب ثانية 00:00:00.500 ثانيتين.
    let allocated = 0;
    while (cursorMs < endMs) {
      const cursor = new Date(cursorMs);
      const nextMidnight = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + 1,
      ).getTime();
      const segmentEndMs = Math.min(endMs, nextMidnight);
      const cumulative = Math.floor((segmentEndMs - startMs) / 1000);
      const segmentSeconds = cumulative - allocated;
      allocated = cumulative;
      if (segmentSeconds > 0) {
        this.store.addPlaySeconds(dateKey(cursor), segmentSeconds);
      }
      cursorMs = segmentEndMs;
    }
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
