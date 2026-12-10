import { beforeEach, describe, expect, it } from 'vitest';
import { hashPin, makeResetQuestion, ParentGate } from '../../src/services/parent-gate';
import { ProgressStore } from '../../src/services/progress';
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
});
