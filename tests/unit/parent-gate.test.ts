import { beforeEach, describe, expect, it } from 'vitest';
import { hashPin, makeResetQuestion, ParentGate } from '../../src/services/parent-gate';
import { ProgressStore, PROGRESS_KEY } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';

describe('ParentGate (SC6)', () => {
  let store: ProgressStore;
  let gate: ParentGate;

  beforeEach(() => {
    store = new ProgressStore(new MemoryBackend());
    gate = new ParentGate(store);
  });

  it('first entry needs setup (no PIN yet); setup accepts exactly 4 digits', () => {
    expect(gate.needsSetup()).toBe(true);
    expect(gate.setPin('123')).toBe(false);
    expect(gate.setPin('12345')).toBe(false);
    expect(gate.setPin('12a4')).toBe(false);
    expect(gate.setPin('2468')).toBe(true);
    expect(gate.needsSetup()).toBe(false);
  });

  it('wrong PIN stays locked; right PIN opens', () => {
    gate.setPin('2468');
    expect(gate.verify('0000')).toBe(false);
    expect(gate.verify('2468')).toBe(true);
  });

  it('PIN is stored hashed, never in plain text', () => {
    gate.setPin('2468');
    expect(store.getPinHash()).not.toBe('2468');
    expect(store.getPinHash()).toBe(hashPin('2468'));
    expect(hashPin('2468')).not.toBe(hashPin('2469'));
  });

  it('reset question is a hard multiplication (12-19 x 3-9) with a matching answer', () => {
    const q = makeResetQuestion(() => 0.5);
    expect(q.a).toBeGreaterThanOrEqual(12);
    expect(q.a).toBeLessThanOrEqual(19);
    expect(q.b).toBeGreaterThanOrEqual(3);
    expect(q.b).toBeLessThanOrEqual(9);
    expect(q.answer).toBe(q.a * q.b);
    expect(q.text).toContain(String(q.a));
    expect(q.text).toContain(String(q.b));
  });

  it('correct reset answer allows a new PIN; wrong answer does not', () => {
    gate.setPin('2468');
    const q = makeResetQuestion(() => 0.5);
    expect(gate.checkReset(q, q.answer + 1)).toBe(false);
    expect(gate.verify('2468')).toBe(true); // old PIN still stands
    expect(gate.checkReset(q, q.answer)).toBe(true);
    expect(gate.setPin('1357')).toBe(true);
    expect(gate.verify('1357')).toBe(true);
    expect(gate.verify('2468')).toBe(false);
  });

  it('resetPin() clears the old PIN so a new one must be set (F2)', () => {
    gate.setPin('2468');
    expect(gate.needsSetup()).toBe(false);
    gate.resetPin();
    expect(gate.needsSetup()).toBe(true);
    expect(gate.verify('2468')).toBe(false);
    expect(gate.setPin('1357')).toBe(true);
    expect(gate.verify('1357')).toBe(true);
  });

  it('0000 is a weak PIN and can never be set (QA-8)', () => {
    expect(ParentGate.isWeakPin('0000')).toBe(true);
    expect(ParentGate.isWeakPin('2468')).toBe(false);
    expect(gate.setPin('0000')).toBe(false);
    expect(gate.needsSetup()).toBe(true);
  });

  it('ten wrong attempts lock the gate for a minute; the right PIN works again after (QA-8)', () => {
    let nowMs = 1_000_000;
    const clocked = new ParentGate(store, () => nowMs);
    clocked.setPin('2468');
    // Five wrong attempts (QA Q8) must NOT lock the gate yet.
    for (let i = 0; i < 5; i++) expect(clocked.verify('0000')).toBe(false);
    expect(clocked.isLockedOut()).toBe(false);
    expect(clocked.verify('2468')).toBe(true);
    // Five more wrong in a row reach the limit and lock it.
    for (let i = 0; i < 10; i++) expect(clocked.verify('0000')).toBe(false);
    expect(clocked.isLockedOut()).toBe(true);
    expect(clocked.verify('2468')).toBe(false);
    // 59 seconds later still locked; at 60 seconds the right PIN opens.
    nowMs += 59_000;
    expect(clocked.isLockedOut()).toBe(true);
    nowMs += 1_000;
    expect(clocked.isLockedOut()).toBe(false);
    expect(clocked.verify('2468')).toBe(true);
  });

  it('resetPin() clears a lockout (QA-8)', () => {
    let nowMs = 1_000_000;
    const clocked = new ParentGate(store, () => nowMs);
    clocked.setPin('2468');
    for (let i = 0; i < 10; i++) clocked.verify('0000');
    expect(clocked.isLockedOut()).toBe(true);
    clocked.resetPin();
    expect(clocked.isLockedOut()).toBe(false);
    expect(clocked.needsSetup()).toBe(true);
  });

  // Konan defect at f8a9605: the counters/lockouts were in-memory only,
  // so restarting the app reset both guards. Rebuilding the store and
  // gate from the same backend simulates a restart.
  it('PIN counter and lockout survive a restart; expired lockout frees the gate', async () => {
    let nowMs = 1_000_000;
    const backend = new MemoryBackend();
    const restart = async (): Promise<{ store: ProgressStore; gate: ParentGate }> => {
      const freshStore = new ProgressStore(backend);
      await freshStore.ready;
      return { store: freshStore, gate: new ParentGate(freshStore, () => nowMs) };
    };

    const first = await restart();
    first.gate.setPin('2468');
    for (let i = 0; i < 9; i++) expect(first.gate.verify('0000')).toBe(false);
    await first.store.flush();

    // Restart: the nine failures are still counted, one more locks.
    const second = await restart();
    expect(second.gate.isLockedOut()).toBe(false);
    expect(second.gate.verify('0000')).toBe(false);
    expect(second.gate.isLockedOut()).toBe(true);
    await second.store.flush();

    // Restart again: the lockout itself survived, right PIN refused.
    const third = await restart();
    expect(third.gate.isLockedOut()).toBe(true);
    expect(third.gate.verify('2468')).toBe(false);

    // After the minute the expired lockout does not imprison, and the
    // legitimate success clears the counter for the next restart too.
    nowMs += 60_000;
    expect(third.gate.isLockedOut()).toBe(false);
    expect(third.gate.verify('2468')).toBe(true);
    for (let i = 0; i < 9; i++) expect(third.gate.verify('0000')).toBe(false);
    expect(third.gate.isLockedOut()).toBe(false);
    await third.store.flush();
    const fourth = await restart();
    expect(fourth.gate.verify('2468')).toBe(true);
  });

  it('recovery counter and lockout survive a restart; expired lockout frees recovery', async () => {
    let nowMs = 1_000_000;
    const backend = new MemoryBackend();
    const restart = async (): Promise<{ store: ProgressStore; gate: ParentGate }> => {
      const freshStore = new ProgressStore(backend);
      await freshStore.ready;
      return { store: freshStore, gate: new ParentGate(freshStore, () => nowMs) };
    };
    const q = makeResetQuestion(() => 0.5);

    const first = await restart();
    first.gate.setPin('2468');
    expect(first.gate.checkReset(q, q.answer + 1)).toBe(false);
    expect(first.gate.checkReset(q, q.answer + 1)).toBe(false);
    await first.store.flush();

    // Restart: only one recovery attempt remains, and it locks.
    const second = await restart();
    expect(second.gate.resetAttemptsLeft()).toBe(1);
    expect(second.gate.checkReset(q, q.answer + 1)).toBe(false);
    expect(second.gate.isResetLockedOut()).toBe(true);
    await second.store.flush();

    // Restart again: still locked, even the right answer is refused.
    const third = await restart();
    expect(third.gate.isResetLockedOut()).toBe(true);
    expect(third.gate.checkReset(q, q.answer)).toBe(false);

    nowMs += 60_000;
    expect(third.gate.isResetLockedOut()).toBe(false);
    expect(third.gate.checkReset(q, q.answer)).toBe(true);
    expect(third.gate.resetAttemptsLeft()).toBe(3);
  });

  it('pre-v1.0.3 progress without lock fields loads intact and unlocked', async () => {
    const backend = new MemoryBackend();
    await backend.set(
      PROGRESS_KEY,
      JSON.stringify({
        stars: { 'letter-alif': 123 },
        timeLimitMinutes: 45,
        ageGroup: '5-7',
        pinHash: hashPin('2468'),
        playSecondsByDate: {},
      }),
    );
    const oldStore = new ProgressStore(backend);
    await oldStore.ready;
    const oldGate = new ParentGate(oldStore);
    expect(oldStore.hasStar('letter-alif')).toBe(true);
    expect(oldStore.getTimeLimit()).toBe(45);
    expect(oldGate.isLockedOut()).toBe(false);
    expect(oldGate.isResetLockedOut()).toBe(false);
    expect(oldGate.verify('2468')).toBe(true);
  });
});
