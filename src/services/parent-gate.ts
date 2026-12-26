// Parents gate: 4-digit PIN set at first entry; forgotten PIN is recovered
// with a hard multiplication question (spec §8 S7, Q5 decision).
// The PIN is stored as a hash, never plain text. This is obfuscation against
// a curious child reading stored data, not security against an attacker.
import type { ParentGateLockState, ProgressStore } from './progress';

export function hashPin(pin: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < pin.length; i++) {
    const ch = pin.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export interface ResetQuestion {
  a: number;
  b: number;
  answer: number;
  text: string;
}

/** Hard multiplication: 12–19 × 3–9 — not solvable by a child under 7. */
export function makeResetQuestion(random: () => number = Math.random): ResetQuestion {
  const a = 12 + Math.floor(random() * 8);
  const b = 3 + Math.floor(random() * 7);
  return { a, b, answer: a * b, text: `كم ناتج ${a} × ${b} ؟` };
}

export class ParentGate {
  // إذن استرجاع في الذاكرة فقط (كونان 2026-12-20): إجابة صحيحة
  // لا تمسح الرمز القديم فوراً، وإلا فتح الخروج/إعادة التشغيل
  // شاشة الإعداد لأي شخص تالٍ ومنه الطفل. يُمسح القديم لحظة
  // حفظ الجديد فقط، والإذن يموت مع lock()/حفظ الجديد.
  private resetAuthorized = false;
  // QA-8: brute-force guard. Ten consecutive wrong attempts lock the gate
  // for one minute. The limit sits above five on purpose: QA's Q8 pins
  // that five wrong attempts followed by the right PIN still opens the
  // gate (a curious child mashing keys), so the lockout must not engage
  // at five — ten wrong in a row is a guessing attack, not curiosity.
  private static readonly MAX_WRONG_ATTEMPTS = 10;
  private static readonly LOCKOUT_MS = 60_000;

  // The counters and lockout deadlines live in the durable progress
  // store, not in this object: the gate is rebuilt on every launch, and
  // in-memory state would reset both guards on restart (Konan defect).
  // Konan 2026-12-16: the recovery question must not accept unlimited
  // guesses on the same question (that bypassed the PIN lockout).
  // Three wrong answers lock recovery for a minute; the screen also
  // rotates to a fresh question after every wrong answer.
  private static readonly MAX_RESET_ATTEMPTS = 3;
  // Session unlock: the parents route is reachable only after a PIN
  // verify/setup in this session — a direct #/parents hash must bounce
  // to the gate (Konan: «قسم الأهل بلا PIN»).
  private unlocked = false;

  constructor(
    private readonly store: ProgressStore,
    private readonly now: () => number = Date.now,
  ) {}

  private lockState(): ParentGateLockState {
    return this.store.getParentGateLock();
  }

  private saveLockState(patch: Partial<ParentGateLockState>): void {
    this.store.setParentGateLock({ ...this.lockState(), ...patch });
  }

  needsSetup(): boolean {
    return this.store.getPinHash() === null;
  }

  /** A PIN a curious child guesses first — never settable. */
  static isWeakPin(pin: string): boolean {
    return pin === '0000';
  }

  setPin(pin: string): boolean {
    if (!/^\d{4}$/.test(pin) || ParentGate.isWeakPin(pin)) return false;
    // فوق رمز قائم: بإذن استرجاع فقط، لا بمجرد فتح شاشة الإعداد.
    if (this.store.getPinHash() !== null && !this.resetAuthorized) return false;
    this.resetAuthorized = false;
    this.store.setPinHash(hashPin(pin));
    this.saveLockState({ failedAttempts: 0, lockedUntilMs: 0 });
    this.unlocked = true;
    return true;
  }

  /** True while the gate is locked out after too many wrong attempts. */
  isLockedOut(): boolean {
    // An expired deadline never imprisons: it is only a timestamp.
    return this.now() < this.lockState().lockedUntilMs;
  }

  verify(pin: string): boolean {
    const stored = this.store.getPinHash();
    if (stored === null) return false;
    if (this.isLockedOut()) return false;
    if (hashPin(pin) === stored) {
      this.saveLockState({ failedAttempts: 0, lockedUntilMs: 0 });
      this.unlocked = true;
      return true;
    }
    const failedAttempts = this.lockState().failedAttempts + 1;
    if (failedAttempts >= ParentGate.MAX_WRONG_ATTEMPTS) {
      this.saveLockState({
        failedAttempts: 0,
        lockedUntilMs: this.now() + ParentGate.LOCKOUT_MS,
      });
    } else {
      this.saveLockState({ failedAttempts });
    }
    return false;
  }

  /** True only after a PIN verify/setup in this session. */
  isUnlocked(): boolean {
    return this.unlocked;
  }

  /** Leaving the parents section re-locks it (direct hash then bounces). */
  lock(): void {
    this.unlocked = false;
    this.resetAuthorized = false;
  }

  /** True only in the session where the reset answer was correct. */
  isResetAuthorized(): boolean {
    return this.resetAuthorized;
  }

  isResetLockedOut(): boolean {
    return this.now() < this.lockState().resetLockedUntilMs;
  }

  resetAttemptsLeft(): number {
    if (this.isResetLockedOut()) return 0;
    return ParentGate.MAX_RESET_ATTEMPTS - this.lockState().resetFailedAttempts;
  }

  checkReset(question: ResetQuestion, answer: number): boolean {
    if (this.isResetLockedOut()) return false;
    if (Number(answer) === question.answer) {
      this.saveLockState({ resetFailedAttempts: 0, resetLockedUntilMs: 0 });
      this.resetAuthorized = true;
      return true;
    }
    const resetFailedAttempts = this.lockState().resetFailedAttempts + 1;
    if (resetFailedAttempts >= ParentGate.MAX_RESET_ATTEMPTS) {
      this.saveLockState({
        resetFailedAttempts: 0,
        resetLockedUntilMs: this.now() + ParentGate.LOCKOUT_MS,
      });
    } else {
      this.saveLockState({ resetFailedAttempts });
    }
    return false;
  }

  /** A correct reset answer clears the old PIN so a new one can be set. */
  resetPin(): void {
    this.store.setPinHash(null);
    // Recovery by the parent also clears any lockout.
    this.saveLockState({
      failedAttempts: 0,
      lockedUntilMs: 0,
      resetFailedAttempts: 0,
      resetLockedUntilMs: 0,
    });
    this.unlocked = false;
  }
}
