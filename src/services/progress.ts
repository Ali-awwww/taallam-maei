// Local-only progress store (spec §10). Durable storage is Capacitor
// Preferences — never localStorage (WebView localStorage can be wiped with
// browser data and the child would lose all stars). The store keeps a
// synchronous in-memory copy so screens keep their sync interface; every
// mutation is written through to the async backend. A one-time migration
// adopts data saved under the old localStorage key, then deletes it.
import type { KeyValueBackend } from './storage';

export type AgeGroup = '3-5' | '5-7';

/**
 * Parents-gate brute-force guard state (QA-8). Persisted with the rest of
 * the progress data: keeping the counters/lockouts in memory only meant
 * restarting the app handed a child a fresh set of PIN guesses and
 * recovery answers every launch (Konan defect at f8a9605).
 */
export interface ParentGateLockState {
  failedAttempts: number;
  lockedUntilMs: number;
  resetFailedAttempts: number;
  resetLockedUntilMs: number;
}

export interface ProgressData {
  stars: Record<string, number>;
  timeLimitMinutes: number | null;
  ageGroup: AgeGroup | null;
  pinHash: string | null;
  playSecondsByDate: Record<string, number>;
  parentGate: ParentGateLockState;
}

export const PROGRESS_KEY = 'taallammaei-progress-v1';

export function defaultProgress(): ProgressData {
  return {
    stars: {},
    timeLimitMinutes: 30,
    ageGroup: null,
    pinHash: null,
    playSecondsByDate: {},
    parentGate: {
      failedAttempts: 0,
      lockedUntilMs: 0,
      resetFailedAttempts: 0,
      resetLockedUntilMs: 0,
    },
  };
}

/**
 * Shape validation on load (Konan 2026-12-16: «تحميل تقدم بلا تحقق شكل»).
 * Stored JSON is untrusted: a wrong-typed field (stars as a string, an
 * age group outside the two values, a string time limit, a numeric PIN
 * hash, negative play seconds) must fall back to its default instead of
 * crashing screens or silently disabling the parents gate / time limit.
 * Valid fields survive even when a sibling field is corrupt.
 */
export function sanitizeProgress(parsed: unknown): ProgressData {
  const out = defaultProgress();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  const p = parsed as Record<string, unknown>;

  if (p.stars && typeof p.stars === 'object' && !Array.isArray(p.stars)) {
    for (const [id, at] of Object.entries(p.stars as Record<string, unknown>)) {
      if (typeof at === 'number' && Number.isFinite(at) && at > 0) out.stars[id] = at;
    }
  }
  if (p.timeLimitMinutes === null) out.timeLimitMinutes = null;
  else if (
    typeof p.timeLimitMinutes === 'number' &&
    Number.isFinite(p.timeLimitMinutes) &&
    // Konan: 0.5 floored to a 0 limit locked lessons forever (even
    // unlockByParent could not open 0>=0). A limit that does not stay
    // positive after flooring falls back to the default.
    Math.floor(p.timeLimitMinutes) >= 1
  ) {
    out.timeLimitMinutes = Math.floor(p.timeLimitMinutes);
  }
  if (p.ageGroup === '3-5' || p.ageGroup === '5-7') out.ageGroup = p.ageGroup;
  if (typeof p.pinHash === 'string' && /^[0-9a-f]{8,64}$/i.test(p.pinHash)) {
    out.pinHash = p.pinHash;
  }
  // Gate lock state: absent in pre-v1.0.3 data (defaults stand, old
  // progress reads intact); a corrupt field falls back to 0 on its own
  // instead of discarding the whole lock state or the progress.
  if (p.parentGate && typeof p.parentGate === 'object' && !Array.isArray(p.parentGate)) {
    const g = p.parentGate as Record<string, unknown>;
    for (const field of [
      'failedAttempts',
      'lockedUntilMs',
      'resetFailedAttempts',
      'resetLockedUntilMs',
    ] as const) {
      const value = g[field];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        // موعد قفل بلا سقف (كونان 2026-12-20): القفل الشرعي دقيقة
        // واحدة، فتصحيح ساعة/فساد قيمة لا يقفل قسم الأهل سنوات.
        const isDeadline = field === 'lockedUntilMs' || field === 'resetLockedUntilMs';
        out.parentGate[field] = isDeadline
          ? Math.min(Math.floor(value), Date.now() + 60_000)
          : Math.floor(value);
      }
    }
  }
  const seconds = sanitizeSecondsMap(p.playSecondsByDate);
  if (seconds) out.playSecondsByDate = seconds;
  else {
    // Pre-migration shape: whole minutes per date.
    const minutes = sanitizeSecondsMap(p.playMinutesByDate);
    if (minutes) {
      for (const [date, m] of Object.entries(minutes)) out.playSecondsByDate[date] = m * 60;
    }
  }
  return out;
}

function sanitizeSecondsMap(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const out: Record<string, number> = {};
  for (const [date, secs] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (typeof secs === 'number' && Number.isFinite(secs) && secs >= 0) {
      out[date] = Math.floor(secs);
    }
  }
  return out;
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
        this.data = sanitizeProgress(JSON.parse(raw) as unknown);
      } catch {
        this.data = defaultProgress();
      }
    }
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

  getParentGateLock(): ParentGateLockState {
    return { ...this.data.parentGate };
  }

  setParentGateLock(state: ParentGateLockState): void {
    this.data.parentGate = { ...state };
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
