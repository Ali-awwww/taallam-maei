// Numbers 1-10. The child counts apples (تفاح) — one apple picture, repeated.
// Human-voice audio is pending (see BUILD-1.0.0.md).
import type { NumberItem } from './types';

const NAMES = ['واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

export const NUMBERS: NumberItem[] = NAMES.map((name, i) => {
  const value = i + 1;
  return {
    id: `number-${value}`,
    value,
    name,
    countWord: 'تفاحة',
    image: 'art/apple.svg',
    audioName: `audio/numbers/${value}-name.mp3`,
  };
});
