// Hash router. Lesson time counts only on lesson routes (spec §10);
// navigating away records the elapsed seconds, and a periodic watch
// (startWatch) records time and locks mid-lesson when the daily limit is
// reached (spec §8 S8). When the daily limit is reached, lesson routes
// redirect to the time-up screen (S8).
// Android back works through WebView history because every route is a hash.
import type { PlayTimer } from './services/timer';

export type RouteHandler = (params: string[]) => void;

const LESSON_PREFIXES = ['letters', 'letter', 'numbers', 'colors', 'surahs', 'surah'];

export class Router {
  private routes = new Map<string, RouteHandler>();
  private currentRoute = '';
  private enteredAt = 0;
  // Sub-second lesson time carried between records (Konan): hopping
  // between lesson screens in <1s steps used to record nothing at all.
  private remainderMs = 0;
  private watchId: ReturnType<typeof setInterval> | null = null;
  private hidden = false;

  constructor(
    private readonly timer: PlayTimer,
    private readonly onLocked: () => void,
  ) {}

  register(prefix: string, handler: RouteHandler): void {
    this.routes.set(prefix, handler);
  }

  navigate(hash: string): void {
    const clean = hash.replace(/^#\/?/, '');
    if (clean === this.currentRoute) return;
    this.recordLessonTime();
    if (this.isLessonRoute(clean) && this.timer.isLocked()) {
      this.onLocked();
      return;
    }
    window.location.hash = `#/${clean}`;
  }

  /** Called on hashchange / boot with the raw hash. */
  handle(rawHash: string): void {
    const clean = rawHash.replace(/^#\/?/, '');
    if (clean === this.currentRoute) return;
    this.recordLessonTime();
    if (this.isLessonRoute(clean) && this.timer.isLocked()) {
      this.onLocked();
      return;
    }
    this.enter(clean);
  }

  back(): void {
    window.history.back();
  }

  /** Re-render the current route (e.g. after a settings change). */
  refresh(): void {
    if (!this.currentRoute) return;
    const clean = this.currentRoute;
    this.currentRoute = '';
    this.enter(clean);
  }

  current(): string {
    return this.currentRoute;
  }

  /**
   * Force the current route without rendering (used by the lock path so
   * lesson time stops counting while S8 is shown — F16).
   */
  setCurrent(route: string): void {
    this.currentRoute = route;
    this.enteredAt = Date.now();
  }

  /**
   * Start the periodic watch: every interval, record the elapsed lesson
   * seconds and lock mid-lesson when the limit is reached (F3).
   */
  startWatch(intervalMs = 15000): void {
    this.stopWatch();
    this.watchId = setInterval(() => this.tick(), intervalMs);
  }

  stopWatch(): void {
    if (this.watchId !== null) {
      clearInterval(this.watchId);
      this.watchId = null;
    }
  }

  /**
   * Background/foreground (Konan: «زمن الخلفية»): hiding the app records
   * the lesson seconds so far and pauses the clock; showing it restarts
   * the clock, so time spent in the background never counts as play.
   */
  handleVisibility(hidden: boolean): void {
    if (hidden) {
      this.recordLessonTime();
      this.hidden = true;
      // تجاوز الحد أثناء الإخفاء يقفل فوراً (كونان 2026-12-20)،
      // لا عند tick التالية بعد العودة بما يصل 15 ثانية إضافية.
      if (this.currentRoute && this.isLessonRoute(this.currentRoute) && this.timer.isLocked()) {
        this.onLocked();
      }
    } else {
      this.hidden = false;
      this.enteredAt = Date.now();
      if (this.currentRoute && this.isLessonRoute(this.currentRoute) && this.timer.isLocked()) {
        this.onLocked();
      }
    }
  }

  /** One watch step: record elapsed seconds, then lock if the limit hit. */
  tick(): void {
    if (this.hidden) return;
    if (!this.currentRoute || !this.isLessonRoute(this.currentRoute)) return;
    this.recordLessonTime();
    if (this.timer.isLocked()) this.onLocked();
  }

  private enter(clean: string): void {
    this.currentRoute = clean;
    this.enteredAt = Date.now();
    const [prefix, ...params] = clean.split('/').filter(Boolean);
    const handler = this.routes.get(prefix || 'home') ?? this.routes.get('home');
    handler?.(params);
  }

  private isLessonRoute(clean: string): boolean {
    const prefix = clean.split('/').filter(Boolean)[0] ?? 'home';
    return LESSON_PREFIXES.includes(prefix);
  }

  private recordLessonTime(): void {
    if (this.hidden) return;
    if (!this.currentRoute || !this.isLessonRoute(this.currentRoute)) return;
    const elapsedMs = this.remainderMs + (Date.now() - this.enteredAt);
    // The watch records every 15s, so a foreground gap is ~15s. Cap one
    // record at 30s: a throttled/backgrounded WebView that never fired
    // visibilitychange can no longer dump hours into today's counter.
    const seconds = Math.min(30, Math.floor(elapsedMs / 1000));
    if (seconds > 0) this.timer.recordSeconds(seconds);
    // Keep the sub-second remainder for the next record instead of
    // throwing it away; a capped record drops the excess with it.
    this.remainderMs = seconds >= 30 ? 0 : elapsedMs - seconds * 1000;
    this.enteredAt = Date.now();
  }
}
