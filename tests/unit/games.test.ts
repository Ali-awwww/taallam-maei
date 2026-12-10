import { describe, expect, it } from 'vitest';
import { CountingSession } from '../../src/game/counting';
import { SurahPlayer } from '../../src/game/surah-player';
import { SURAHS } from '../../src/content/surahs';

describe('CountingSession (SC3)', () => {
  it('tapping each item counts it; tapping all completes the lesson', () => {
    const session = new CountingSession(5);
    for (let i = 0; i < 5; i++) {
      const res = session.tap(i);
      expect(res.counted).toBe(true);
      expect(res.count).toBe(i + 1);
    }
    expect(session.isComplete()).toBe(true);
  });

  it('tapping the same item twice counts only once', () => {
    const session = new CountingSession(3);
    expect(session.tap(0).counted).toBe(true);
    expect(session.tap(0).counted).toBe(false);
    expect(session.countedCount()).toBe(1);
    expect(session.isComplete()).toBe(false);
  });

  it('out-of-range taps are ignored', () => {
    const session = new CountingSession(3);
    expect(session.tap(-1).counted).toBe(false);
    expect(session.tap(3).counted).toBe(false);
    expect(session.countedCount()).toBe(0);
  });
});

describe('SurahPlayer (SC4)', () => {
  const ikhlas = SURAHS.find((s) => s.number === 112)!;

  it('starts at ayah 1; next/prev move; replay stays on the same ayah', () => {
    const p = new SurahPlayer(ikhlas);
    expect(p.currentAyah().number).toBe(1);
    expect(p.next()).toBe(true);
    expect(p.currentAyah().number).toBe(2);
    expect(p.prev()).toBe(true);
    expect(p.currentAyah().number).toBe(1);
    expect(p.prev()).toBe(false);
    expect(p.currentAyah().number).toBe(1);
  });

  it('next() at the last ayah returns false and stays put', () => {
    const p = new SurahPlayer(ikhlas);
    p.goTo(3);
    expect(p.next()).toBe(false);
    expect(p.currentAyah().number).toBe(4);
  });

  it('hearing every ayah completes the surah and earns the star', () => {
    const p = new SurahPlayer(ikhlas);
    expect(p.isComplete()).toBe(false);
    p.markHeard(0);
    p.markHeard(1);
    p.markHeard(2);
    expect(p.isComplete()).toBe(false);
    p.markHeard(3);
    expect(p.isComplete()).toBe(true);
  });

  it('marking the same ayah twice does not double-count', () => {
    const p = new SurahPlayer(ikhlas);
    p.markHeard(0);
    p.markHeard(0);
    expect(p.heardCount()).toBe(1);
  });

  it('autoplay is off by default and toggles (F5)', () => {
    const p = new SurahPlayer(ikhlas);
    expect(p.isAutoplay()).toBe(false);
    p.setAutoplay(true);
    expect(p.isAutoplay()).toBe(true);
    p.setAutoplay(false);
    expect(p.isAutoplay()).toBe(false);
  });

  it('reset() restarts from ayah 1 with no ayahs heard (F5 replay)', () => {
    const p = new SurahPlayer(ikhlas);
    p.markHeard(0);
    p.markHeard(1);
    p.goTo(2);
    p.setAutoplay(true);
    p.reset();
    expect(p.currentIndex()).toBe(0);
    expect(p.currentAyah().number).toBe(1);
    expect(p.heardCount()).toBe(0);
    expect(p.isComplete()).toBe(false);
    expect(p.isAutoplay()).toBe(true);
  });

  it('play-on-mount is a one-shot flag for next/prev (spec §8 S4)', () => {
    const p = new SurahPlayer(ikhlas);
    expect(p.consumePlayOnMount()).toBe(false);
    p.setPlayOnMount();
    expect(p.consumePlayOnMount()).toBe(true);
    expect(p.consumePlayOnMount()).toBe(false);
  });

  it('isHeard() reports heard ayahs only — skipping never counts (QA-6)', () => {
    const p = new SurahPlayer(ikhlas);
    p.goTo(2);
    expect(p.isHeard(0)).toBe(false);
    expect(p.isHeard(1)).toBe(false);
    expect(p.isHeard(2)).toBe(false);
    p.markHeard(0);
    expect(p.isHeard(0)).toBe(true);
    expect(p.isHeard(1)).toBe(false);
    expect(p.isHeard(2)).toBe(false);
  });

  it('clearPlayOnMount() drops a pending play whose navigation was aborted (QA-5)', () => {
    const p = new SurahPlayer(ikhlas);
    p.setPlayOnMount();
    p.clearPlayOnMount();
    expect(p.consumePlayOnMount()).toBe(false);
  });
});
