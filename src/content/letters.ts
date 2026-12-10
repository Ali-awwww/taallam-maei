// Approved 28-letter word list (spec §7, Q6 approved as-is).
// Human-voice audio is pending (see BUILD-1.0.0.md): paths are reserved here
// and the audio engine degrades gracefully until the recordings land.
import type { LetterItem } from './types';

const WORDS: Array<[string, string, string]> = [
  // [id, letter, word]
  ['alif', 'أ', 'أسد'],
  ['ba', 'ب', 'بطة'],
  ['ta', 'ت', 'تفاحة'],
  ['tha', 'ث', 'ثعلب'],
  ['jim', 'ج', 'جمل'],
  ['ha', 'ح', 'حصان'],
  ['kha', 'خ', 'خروف'],
  ['dal', 'د', 'دجاجة'],
  ['dhal', 'ذ', 'ذئب'],
  ['ra', 'ر', 'رمان'],
  ['zay', 'ز', 'زرافة'],
  ['sin', 'س', 'سمكة'],
  ['shin', 'ش', 'شمس'],
  ['sad', 'ص', 'صقر'],
  ['dad', 'ض', 'ضفدع'],
  ['tah', 'ط', 'طائر'],
  ['zah', 'ظ', 'ظبي'],
  ['ain', 'ع', 'عصفور'],
  ['ghain', 'غ', 'غزال'],
  ['fa', 'ف', 'فيل'],
  ['qaf', 'ق', 'قمر'],
  ['kaf', 'ك', 'كتاب'],
  ['lam', 'ل', 'ليمون'],
  ['mim', 'م', 'موز'],
  ['nun', 'ن', 'نحلة'],
  ['hah', 'هـ', 'هدية'],
  ['waw', 'و', 'وردة'],
  ['ya', 'ي', 'يد'],
];

export const LETTERS: LetterItem[] = WORDS.map(([id, letter, word]) => ({
  id,
  letter,
  word,
  image: `art/letters/${id}.svg`,
  audioLetter: `audio/letters/${id}-letter.mp3`,
  audioWord: `audio/letters/${id}-word.mp3`,
}));
