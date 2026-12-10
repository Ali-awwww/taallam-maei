// The 8 approved colors (spec §7). Human-voice audio is pending.
import type { ColorItem } from './types';

export const COLORS: ColorItem[] = [
  { id: 'red', name: 'أحمر', hex: '#E5484D', audio: 'audio/colors/red.mp3' },
  { id: 'blue', name: 'أزرق', hex: '#3B82F6', audio: 'audio/colors/blue.mp3' },
  { id: 'yellow', name: 'أصفر', hex: '#FACC15', audio: 'audio/colors/yellow.mp3' },
  { id: 'green', name: 'أخضر', hex: '#22C55E', audio: 'audio/colors/green.mp3' },
  { id: 'white', name: 'أبيض', hex: '#FFFFFF', audio: 'audio/colors/white.mp3' },
  { id: 'black', name: 'أسود', hex: '#1F2937', audio: 'audio/colors/black.mp3' },
  { id: 'orange', name: 'برتقالي', hex: '#F97316', audio: 'audio/colors/orange.mp3' },
  { id: 'purple', name: 'بنفسجي', hex: '#8B5CF6', audio: 'audio/colors/purple.mp3' },
];
