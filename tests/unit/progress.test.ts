import { beforeEach, describe, expect, it } from 'vitest';
import { ProgressStore, PROGRESS_KEY } from '../../src/services/progress';
import { MemoryBackend } from '../../src/services/storage';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => void data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    length: 0,
  } as Storage;
}

describe('ProgressStore', () => {
  let backend: MemoryBackend;
  let store: ProgressStore;

  beforeEach(() => {
    backend = new MemoryBackend();
    store = new ProgressStore(backend);
  });

  it('starts empty: 0 stars, default 30-minute limit, no age group, no PIN', () => {
    expect(store.totalStars()).toBe(0);
    expect(store.getTimeLimit()).toBe(30);
    expect(store.getAgeGroup()).toBeNull();
    expect(store.getPinHash()).toBeNull();
  });

  it('completeLesson records a star once; a second completion adds nothing', () => {
    expect(store.completeLesson('letter-alif')).toBe(true);
    expect(store.completeLesson('letter-alif')).toBe(false);
    expect(store.totalStars()).toBe(1);
    expect(store.hasStar('letter-alif')).toBe(true);
    expect(store.hasStar('letter-ba')).toBe(false);
  });

  it('starsFor counts only the requested section', () => {
    store.completeLesson('letter-alif');
    store.completeLesson('letter-ba');
    store.completeLesson('number-3');
    expect(store.starsFor('letter-')).toBe(2);
    expect(store.starsFor('number-')).toBe(1);
    expect(store.starsFor('surah-')).toBe(0);
  });

  it('stars survive a reload (same backend, new store instance)', async () => {
    store.completeLesson('letter-alif');
    await store.flush();
    const reloaded = new ProgressStore(backend);
    await reloaded.ready;
    expect(reloaded.totalStars()).toBe(1);
    expect(reloaded.hasStar('letter-alif')).toBe(true);
  });

  it('clearStars removes stars only — settings and PIN survive', () => {
    store.completeLesson('letter-alif');
    store.setTimeLimit(15);
    store.setPinHash('abc');
    store.clearStars();
    expect(store.totalStars()).toBe(0);
    expect(store.getTimeLimit()).toBe(15);
    expect(store.getPinHash()).toBe('abc');
  });

  it('time limit and age group round-trip, including "no limit"', () => {
    store.setTimeLimit(null);
    expect(store.getTimeLimit()).toBeNull();
    store.setTimeLimit(60);
    expect(store.getTimeLimit()).toBe(60);
    store.setAgeGroup('5-7');
    expect(store.getAgeGroup()).toBe('5-7');
  });

  it('play time is tracked in seconds per day key', () => {
    store.addPlaySeconds('2026-12-10', 45);
    store.addPlaySeconds('2026-12-10', 30);
    store.addPlaySeconds('2026-12-11', 70);
    expect(store.playSeconds('2026-12-10')).toBe(75);
    expect(store.playMinutes('2026-12-10')).toBe(1);
    expect(store.playSeconds('2026-12-11')).toBe(70);
    expect(store.playSeconds('2026-12-12')).toBe(0);
  });

  it('addPlayMinutes still works (whole minutes = 60 seconds each)', () => {
    store.addPlayMinutes('2026-12-10', 10);
    store.addPlayMinutes('2026-12-10', 5);
    expect(store.playMinutes('2026-12-10')).toBe(15);
    expect(store.playSeconds('2026-12-10')).toBe(900);
  });

  it('corrupt stored JSON does not crash — starts fresh', async () => {
    await backend.set(PROGRESS_KEY, '{not json');
    const fresh = new ProgressStore(backend);
    await fresh.ready;
    expect(fresh.totalStars()).toBe(0);
  });

  it('migrates once from the old localStorage key, then deletes it (F4)', async () => {
    const legacy = memoryStorage();
    legacy.setItem(
      PROGRESS_KEY,
      JSON.stringify({
        stars: { 'letter-alif': 1 },
        timeLimitMinutes: 15,
        ageGroup: '3-5',
        pinHash: 'deadbeef',
        playMinutesByDate: { '2026-12-10': 10 },
      }),
    );
    const migrated = new ProgressStore(new MemoryBackend(), legacy);
    await migrated.ready;
    expect(migrated.totalStars()).toBe(1);
    expect(migrated.hasStar('letter-alif')).toBe(true);
    expect(migrated.getTimeLimit()).toBe(15);
    expect(migrated.getAgeGroup()).toBe('3-5');
    expect(migrated.getPinHash()).toBe('deadbeef');
    expect(migrated.playSeconds('2026-12-10')).toBe(600);
    expect(legacy.getItem(PROGRESS_KEY)).toBeNull();
  });

  it('does not touch the legacy key when the backend already has data', async () => {
    const legacy = memoryStorage();
    legacy.setItem(PROGRESS_KEY, JSON.stringify({ stars: { 'letter-ba': 1 } }));
    store.completeLesson('letter-alif');
    await store.flush();
    const reopened = new ProgressStore(backend, legacy);
    await reopened.ready;
    expect(reopened.hasStar('letter-alif')).toBe(true);
    expect(reopened.hasStar('letter-ba')).toBe(false);
    expect(legacy.getItem(PROGRESS_KEY)).not.toBeNull();
  });
});
