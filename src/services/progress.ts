// Local-only progress store (spec §10). Durable storage is Capacitor
// Preferences — never localStorage (WebView localStorage can be wiped with
// browser data and the child would lose all stars). The store keeps a
// synchronous in-memory copy so screens keep their sync interface; every
// mutation is written through to the async backend. A one-time migration
// adopts data saved under the old localStorage key, then deletes it.
import type { KeyValueBackend } from './storage';

export type AgeGroup = '3-5' | '5-7';

export interface ProgressData {
  stars: Record<string, number>;
  timeLimitMinutes: number | null;
  ageGroup: AgeGroup | null;
  pinHash: string | null;
  playSecondsByDate: Record<string, number>;
}

export const PROGRESS_KEY = 'taallammaei-progress-v1';

export function defaultProgress(): ProgressData {
  return {
    stars: {},
    timeLimitMinutes: 30,
    ageGroup: null,
    pinHash: null,
    playSecondsByDate: {},
  };
}

export class ProgressStore {
  private data: ProgressData;
  private pending: Promise<void> = Promise.resolve();
  /** Resolves once the stored data (or the legacy migration) has loaded. */
  readonly ready: Promise<void>;

  constructor(
    private readonly backend: KeyValueBackend,
    private readonly legacy: Storage | null = null,
    private readonly key: string = PROGRESS_KEY,
  ) {
    this.data = defaultProgress();
    this.ready = this.load();
  }

  private async load(): Promise<void> {
    let raw: string | null = null;
    try {
      raw = await this.backend.get(this.key);
    } catch {
      raw = null;
    }
    if (raw === null && this.legacy) {
      // One-time migration from the old localStorage key (v1.0.0 builds
      // that shipped before the Preferences migration).
      try {
        raw = this.legacy.getItem(this.key);
        if (raw !== null) {
          await this.backend.set(this.key, raw);
          this.legacy.removeItem(this.key);
        }
      } catch {
        raw = null;
      }
    }
    if (raw) {
      try {
        this.data = {
          ...defaultProgress(),
          ...this.normalize(
            JSON.parse(raw) as Partial<ProgressData> & { playMinutesByDate?: Record<string, number> },
          ),
        };
      } catch {
        this.data = defaultProgress();
      }
    }
  }

  /** Converts the pre-migration shape (whole minutes) to seconds. */
  private normalize(
    parsed: Partial<ProgressData> & { playMinutesByDate?: Record<string, number> },
  ): Partial<ProgressData> {
    const { playMinutesByDate, ...rest } = parsed;
    const out: Partial<ProgressData> = { ...rest };
    if (playMinutesByDate && !parsed.playSecondsByDate) {
      out.playSecondsByDate = {};
      for (const [date, minutes] of Object.entries(playMinutesByDate)) {
        out.playSecondsByDate[date] = minutes * 60;
      }
    }
    return out;
  }

  private save(): void {
    const snapshot = JSON.stringify(this.data);
    this.pending = this.pending
      .then(() => this.backend.set(this.key, snapshot))
      .catch(() => {
        // Backend write failed: keep in-memory state, never crash the app.
      });
  }

  /** Waits until all queued writes have reached the backend (tests / shutdown). */
  flush(): Promise<void> {
    return this.pending;
  }

  /** Records a star for a completed lesson. Returns true when newly earned. */
  completeLesson(lessonId: string): boolean {
    if (this.data.stars[lessonId]) return false;
    this.data.stars[lessonId] = Date.now();
    this.save();
    return true;
  }

  hasStar(lessonId: string): boolean {
    return Boolean(this.data.stars[lessonId]);
  }

  totalStars(): number {
    return Object.keys(this.data.stars).length;
  }

  starsFor(prefix: string): number {
    return Object.keys(this.data.stars).filter((k) => k.startsWith(prefix)).length;
  }

  completedLessons(): string[] {
    return Object.keys(this.data.stars);
  }

  clearStars(): void {
    this.data.stars = {};
    this.save();
  }

  getTimeLimit(): number | null {
    return this.data.timeLimitMinutes;
  }

  setTimeLimit(minutes: number | null): void {
    this.data.timeLimitMinutes = minutes;
    this.save();
  }

  getAgeGroup(): AgeGroup | null {
    return this.data.ageGroup;
  }

  setAgeGroup(group: AgeGroup): void {
    this.data.ageGroup = group;
    this.save();
  }

  getPinHash(): string | null {
    return this.data.pinHash;
  }

  setPinHash(hash: string | null): void {
    this.data.pinHash = hash;
    this.save();
  }

  addPlaySeconds(dateKey: string, seconds: number): void {
    if (seconds <= 0) return;
    this.data.playSecondsByDate[dateKey] = (this.data.playSecondsByDate[dateKey] ?? 0) + seconds;
    this.save();
  }

  playSeconds(dateKey: string): number {
    return this.data.playSecondsByDate[dateKey] ?? 0;
  }

  addPlayMinutes(dateKey: string, minutes: number): void {
    this.addPlaySeconds(dateKey, minutes * 60);
  }

  playMinutes(dateKey: string): number {
    return Math.floor(this.playSeconds(dateKey) / 60);
  }

  resetDay(dateKey: string): void {
    this.data.playSecondsByDate[dateKey] = 0;
    this.save();
  }
}
