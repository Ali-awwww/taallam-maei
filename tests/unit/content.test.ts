import { describe, expect, it } from 'vitest';
import { ANIMALS } from '../../src/content/animals';
import { COLORS } from '../../src/content/colors';
import { LETTERS } from '../../src/content/letters';
import { NUMBERS } from '../../src/content/numbers';
import { SURAHS, SURAH_SOURCE_NOTE } from '../../src/content/surahs';

describe('letters content', () => {
  it('has exactly 28 letters with unique ids', () => {
    expect(LETTERS).toHaveLength(28);
    expect(new Set(LETTERS.map((l) => l.id)).size).toBe(28);
  });

  it('every word starts with its letter and every item has image + two audio paths', () => {
    for (const item of LETTERS) {
      // The displayed form of هـ carries a tatweel; compare first base letter.
      expect(item.word[0], `${item.id}: word ${item.word} must start with ${item.letter}`).toBe(item.letter[0]);
      expect(item.image).toMatch(/^art\/letters\/[a-z0-9-]+\.svg$/);
      expect(item.audioLetter).toMatch(/^audio\/letters\/[a-z0-9-]+-letter\.mp3$/);
      expect(item.audioWord).toMatch(/^audio\/letters\/[a-z0-9-]+-word\.mp3$/);
    }
  });
});

describe('numbers content', () => {
  it('has numbers 1-10 in order with name, image and two audio paths', () => {
    expect(NUMBERS).toHaveLength(10);
    NUMBERS.forEach((n, i) => {
      expect(n.value).toBe(i + 1);
      expect(n.name.length).toBeGreaterThan(0);
      expect(n.image).toMatch(/\.svg$/);
      expect(n.audioName).toMatch(/^audio\/numbers\/\d+-name\.mp3$/);
    });
  });
});

describe('colors content', () => {
  it('has exactly the 8 approved colors with valid hex', () => {
    expect(COLORS).toHaveLength(8);
    for (const c of COLORS) {
      expect(c.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(c.audio).toMatch(/^audio\/colors\/[a-z0-9-]+\.mp3$/);
    }
    expect(COLORS.map((c) => c.id)).toEqual(
      expect.arrayContaining(['red', 'blue', 'yellow', 'green', 'white', 'black', 'orange', 'purple']),
    );
  });
});

describe('animals content', () => {
  it('has exactly the 10 approved animals with image + audio', () => {
    expect(ANIMALS).toHaveLength(10);
    expect(new Set(ANIMALS.map((a) => a.id)).size).toBe(10);
    for (const a of ANIMALS) {
      expect(a.image).toMatch(/^art\/animals\/[a-z0-9-]+\.svg$/);
      expect(a.audio).toMatch(/^audio\/animals\/[a-z0-9-]+\.mp3$/);
    }
  });
});

describe('surahs content (Tanzil Uthmani — verified source)', () => {
  it('has exactly the 5 approved surahs with the exact ayah counts', () => {
    expect(SURAHS.map((s) => s.number).sort((a, b) => a - b)).toEqual([108, 110, 112, 113, 114]);
    const counts = new Map(SURAHS.map((s) => [s.number, s.ayahs.length]));
    expect(counts.get(112)).toBe(4);
    expect(counts.get(113)).toBe(5);
    expect(counts.get(114)).toBe(6);
    expect(counts.get(108)).toBe(3);
    expect(counts.get(110)).toBe(3);
  });

  it('ayah 1 of every surah starts with the basmala (Tanzil prefixes it to ayah 1)', () => {
    // Compare diacritic-stripped text so the test does not depend on the
    // exact superscript-alef / shadda code points of the Uthmani text.
    const strip = (t: string): string =>
      t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\u0671/g, 'ا');
    for (const s of SURAHS) {
      expect(strip(s.ayahs[0].text).startsWith('بسم الله الرحمن الرحيم')).toBe(true);
    }
  });

  it('every ayah has a per-ayah Husary Muallim audio path and sequential numbering', () => {
    for (const s of SURAHS) {
      s.ayahs.forEach((a, i) => {
        expect(a.number).toBe(i + 1);
        expect(a.audio).toBe(`audio/surahs/${String(s.number).padStart(3, '0')}${String(a.number).padStart(3, '0')}.mp3`);
        expect(a.text.length).toBeGreaterThan(0);
      });
    }
  });

  it('cites the verified source inside the app', () => {
    expect(SURAH_SOURCE_NOTE).toContain('تنزيل');
    expect(SURAH_SOURCE_NOTE).toContain('الحصري');
  });
});
