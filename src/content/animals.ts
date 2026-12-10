// The 10 approved animals (spec §7). Human-voice audio is pending.
// Pictures are original faceless SVGs (tools/make_art.py) — no eyes, no mouth.
import type { AnimalItem } from './types';

const NAMES: Array<[string, string]> = [
  ['cat', 'قط'],
  ['dog', 'كلب'],
  ['bird', 'عصفور'],
  ['fish', 'سمكة'],
  ['lion', 'أسد'],
  ['rabbit', 'أرنب'],
  ['horse', 'حصان'],
  ['duck', 'بطة'],
  ['cow', 'بقرة'],
  ['sheep', 'خروف'],
];

export const ANIMALS: AnimalItem[] = NAMES.map(([id, name]) => ({
  id,
  name,
  image: `art/animals/${id}.svg`,
  audio: `audio/animals/${id}.mp3`,
}));
