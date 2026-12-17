import { beforeEach, describe, expect, it } from 'vitest';
import { ProgressStore } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';
import { dateKey, PlayTimer } from '../../src/services/timer';

describe('dateKey', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 11, 10, 9, 30))).toBe('2026-12-10');
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('PlayTimer (SC7)', () => {
  let backend: MemoryBackend;
  let store: ProgressStore;
  let now: Date;
  let timer: PlayTimer;

  beforeEach(() => {
    backend = new MemoryBackend();
    store = new ProgressStore(backend);
    now = new Date(2026, 11, 10, 10, 0);
    timer = new PlayTimer(store, () => now);
  });

  it('not locked before the limit; locked exactly at the limit', () => {
    expect(timer.isLocked()).toBe(false);
    timer.recordSession(29);
    expect(timer.isLocked()).toBe(false);
    expect(timer.remainingMinutes()).toBe(1);
    timer.recordSession(1);
    expect(timer.isLocked()).toBe(true);
    expect(timer.remainingMinutes()).toBe(0);
  });

  it('no limit means never locked', () => {
    store.setTimeLimit(null);
    timer.recordSession(500);
    expect(timer.isLocked()).toBe(false);
    expect(timer.remainingMinutes()).toBeNull();
  });

  it('midnight resets: minutes from yesterday do not count today', () => {
    timer.recordSession(30);
    expect(timer.isLocked()).toBe(true);
    now = new Date(2026, 11, 11, 8, 0); // next day
    expect(timer.isLocked()).toBe(false);
    expect(timer.minutesPlayedToday()).toBe(0);
  });

  it('reopening the app does NOT bypass the lock (minutes persist in storage)', async () => {
    timer.recordSession(30);
    await store.flush();
    const reopenedStore = new ProgressStore(backend);
    await reopenedStore.ready;
    const reopened = new PlayTimer(reopenedStore, () => now);
    expect(reopened.isLocked()).toBe(true);
  });

  it('unlockByParent clears only today (parent entry to S7)', () => {
    timer.recordSession(30);
    expect(timer.isLocked()).toBe(true);
    timer.unlockByParent();
    expect(timer.isLocked()).toBe(false);
    expect(timer.minutesPlayedToday()).toBe(0);
  });

  it('seconds count: sub-minute sessions accumulate (F3)', () => {
    store.setTimeLimit(1); // 1 minute
    timer.recordSeconds(45);
    expect(timer.secondsPlayedToday()).toBe(45);
    expect(timer.minutesPlayedToday()).toBe(0);
    expect(timer.isLocked()).toBe(false);
    timer.recordSeconds(15);
    expect(timer.secondsPlayedToday()).toBe(60);
    expect(timer.isLocked()).toBe(true);
    expect(timer.remainingSeconds()).toBe(0);
  });

  it('a session crossing midnight is split across both days (Konan)', () => {
    // 30 lesson seconds ending 10s after midnight: 20s belong to the
    // old day, 10s to the new day — not all 30 to the new day.
    now = new Date(2026, 11, 11, 0, 0, 10);
    timer.recordSeconds(30);
    expect(store.playSeconds('2026-12-10')).toBe(20);
    expect(store.playSeconds('2026-12-11')).toBe(10);
    expect(timer.secondsPlayedToday()).toBe(10);
  });

  it('a session ending exactly at midnight belongs to the old day (Konan)', () => {
    now = new Date(2026, 11, 11, 0, 0, 0);
    timer.recordSeconds(30);
    expect(store.playSeconds('2026-12-10')).toBe(30);
    expect(store.playSeconds('2026-12-11')).toBe(0);
  });

  it('remainingSeconds tracks the limit in seconds', () => {
    store.setTimeLimit(30);
    timer.recordSeconds(90);
    expect(timer.remainingSeconds()).toBe(30 * 60 - 90);
  });
});
