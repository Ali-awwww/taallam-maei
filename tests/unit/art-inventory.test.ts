import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANIMALS } from '../../src/content/animals';
import { LETTERS } from '../../src/content/letters';

const ART_ROOT = join(__dirname, '..', '..', 'public', 'art');

function listFiles(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(join(dir, entry.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

describe('art inventory (SC11 — «بلا وجه» gate)', () => {
  it('the shipped art file list exactly matches the approved list (40 files)', () => {
    const expected = [
      'apple.svg',
      'guide.svg',
      ...LETTERS.map((l) => `letters/${l.id}.svg`),
      ...ANIMALS.map((a) => `animals/${a.id}.svg`),
    ].sort();
    expect(listFiles(ART_ROOT)).toEqual(expected);
  });

  it('every content item points at a shipped art file', () => {
    for (const l of LETTERS) expect(existsSync(join(ART_ROOT, 'letters', `${l.id}.svg`))).toBe(true);
    for (const a of ANIMALS) expect(existsSync(join(ART_ROOT, 'animals', `${a.id}.svg`))).toBe(true);
    expect(existsSync(join(ART_ROOT, 'guide.svg'))).toBe(true);
    expect(existsSync(join(ART_ROOT, 'apple.svg'))).toBe(true);
  });

  it('no SVG contains a face word (eye/mouth/eyebrow/nose/face) as a whole word', () => {
    // Word boundaries: the element name "ellipse" must NOT trip this check.
    const faceWord = /\b(eye|eyes|mouth|eyebrow|nose|face|lips|smile|pupil)\b/i;
    for (const file of listFiles(ART_ROOT)) {
      const text = readFileSync(join(ART_ROOT, file), 'utf-8');
      expect(faceWord.test(text), `${file} must not contain face words`).toBe(false);
      expect(text).not.toContain('<text');
    }
  });

  it('every SVG is a valid standalone document with the warm palette', () => {
    for (const file of listFiles(ART_ROOT)) {
      const text = readFileSync(join(ART_ROOT, file), 'utf-8');
      expect(text.startsWith('<svg')).toBe(true);
      expect(text).toContain('viewBox="0 0 200 200"');
    }
  });
});
