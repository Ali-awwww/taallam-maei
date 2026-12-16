// Parents gate: 4-digit PIN set at first entry; forgotten PIN is recovered
// with a hard multiplication question (spec §8 S7, Q5 decision).
// The PIN is stored as a hash, never plain text. This is obfuscation against
// a curious child reading stored data, not security against an attacker.
import type { ProgressStore } from './progress';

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
  // QA-8: brute-force guard. Ten consecutive wrong attempts lock the gate
  // for one minute. The limit sits above five on purpose: QA's Q8 pins
  // that five wrong attempts followed by the right PIN still opens the
  // gate (a curious child mashing keys), so the lockout must not engage
  // at five — ten wrong in a row is a guessing attack, not curiosity.
  private static readonly MAX_WRONG_ATTEMPTS = 10;
  private static readonly LOCKOUT_MS = 60_000;

  private failedAttempts = 0;
  private lockedUntilMs = 0;
  // Konan 2026-12-16: the recovery question must not accept unlimited
  // guesses on the same question (that bypassed the PIN lockout).
  // Three wrong answers lock recovery for a minute; the screen also
  // rotates to a fresh question after every wrong answer.
  private static readonly MAX_RESET_ATTEMPTS = 3;
  private resetFailedAttempts = 0;
  private resetLockedUntilMs = 0;
  // Session unlock: the parents route is reachable only after a PIN
  // verify/setup in this session — a direct #/parents hash must bounce
  // to the gate (Konan: «قسم الأهل بلا PIN»).
  private unlocked = false;

  constructor(
    private readonly store: ProgressStore,
    private readonly now: () => number = Date.now,
  ) {}

  needsSetup(): boolean {
    return this.store.getPinHash() === null;
  }

  /** A PIN a curious child guesses first — never settable. */
  static isWeakPin(pin: string): boolean {
    return pin === '0000';
  }

  setPin(pin: string): boolean {
    if (!/^\d{4}$/.test(pin) || ParentGate.isWeakPin(pin)) return false;
    this.store.setPinHash(hashPin(pin));
    this.failedAttempts = 0;
    this.lockedUntilMs = 0;
    this.unlocked = true;
    return true;
  }

  /** True while the gate is locked out after too many wrong attempts. */
  isLockedOut(): boolean {
    return this.now() < this.lockedUntilMs;
  }

  verify(pin: string): boolean {
    const stored = this.store.getPinHash();
    if (stored === null) return false;
    if (this.isLockedOut()) return false;
    if (hashPin(pin) === stored) {
      this.failedAttempts = 0;
      this.unlocked = true;
      return true;
    }
    this.failedAttempts++;
    if (this.failedAttempts >= ParentGate.MAX_WRONG_ATTEMPTS) {
      this.lockedUntilMs = this.now() + ParentGate.LOCKOUT_MS;
      this.failedAttempts = 0;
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
  }

  isResetLockedOut(): boolean {
    return this.now() < this.resetLockedUntilMs;
  }

  resetAttemptsLeft(): number {
    if (this.isResetLockedOut()) return 0;
    return ParentGate.MAX_RESET_ATTEMPTS - this.resetFailedAttempts;
  }

  checkReset(question: ResetQuestion, answer: number): boolean {
    if (this.isResetLockedOut()) return false;
    if (Number(answer) === question.answer) {
      this.resetFailedAttempts = 0;
      return true;
    }
    this.resetFailedAttempts++;
    if (this.resetFailedAttempts >= ParentGate.MAX_RESET_ATTEMPTS) {
      this.resetLockedUntilMs = this.now() + ParentGate.LOCKOUT_MS;
      this.resetFailedAttempts = 0;
    }
    return false;
  }

  /** A correct reset answer clears the old PIN so a new one can be set. */
  resetPin(): void {
    this.store.setPinHash(null);
    // Recovery by the parent also clears any lockout.
    this.failedAttempts = 0;
    this.lockedUntilMs = 0;
    this.resetFailedAttempts = 0;
    this.resetLockedUntilMs = 0;
    this.unlocked = false;
  }
}
