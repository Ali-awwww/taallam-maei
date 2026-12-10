// Surah text: Tanzil Uthmani (Madina Mushaf), downloaded 2026-12-09 from
// https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&marks=true&sajdah=true&stanween=true&agree=true
// File SHA-256: 7fbe110d829095d6774613c3a44943feeb33c3f6087069ef111a0ac8ea949f1c
// Cross-checked 21/21 ayahs identical against alquran.cloud edition "quran-uthmani".
// Basmala: in Tanzil Uthmani the basmala is PREFIXED to ayah 1 of each surah
// (it is not a separate ayah). Ayah counts: 108:3, 110:3, 112:4, 113:5, 114:6.
// HUMAN REVIEW against a printed mushaf is still required before publish (spec Q2).
// Audio: Al-Husary Al-Mu'allim, per-ayah MP3s from everyayah.com
// (Husary_Muallim_128kbps/<surah 3 digits><ayah 3 digits>.mp3), verified to decode.
import type { SurahItem } from './types';

export const SURAHS: SurahItem[] = [
  {
    id: 'surah-112',
    number: 112,
    name: "الإخلاص",
    ayahs: [
      { number: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ", audio: 'audio/surahs/112001.mp3' },
      { number: 2, text: "ٱللَّهُ ٱلصَّمَدُ", audio: 'audio/surahs/112002.mp3' },
      { number: 3, text: "لَمْ يَلِدْ وَلَمْ يُولَدْ", audio: 'audio/surahs/112003.mp3' },
      { number: 4, text: "وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ", audio: 'audio/surahs/112004.mp3' },
    ],
  },
  {
    id: 'surah-113',
    number: 113,
    name: "الفلق",
    ayahs: [
      { number: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ", audio: 'audio/surahs/113001.mp3' },
      { number: 2, text: "مِن شَرِّ مَا خَلَقَ", audio: 'audio/surahs/113002.mp3' },
      { number: 3, text: "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ", audio: 'audio/surahs/113003.mp3' },
      { number: 4, text: "وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ", audio: 'audio/surahs/113004.mp3' },
      { number: 5, text: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ", audio: 'audio/surahs/113005.mp3' },
    ],
  },
  {
    id: 'surah-114',
    number: 114,
    name: "الناس",
    ayahs: [
      { number: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ", audio: 'audio/surahs/114001.mp3' },
      { number: 2, text: "مَلِكِ ٱلنَّاسِ", audio: 'audio/surahs/114002.mp3' },
      { number: 3, text: "إِلَٰهِ ٱلنَّاسِ", audio: 'audio/surahs/114003.mp3' },
      { number: 4, text: "مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ", audio: 'audio/surahs/114004.mp3' },
      { number: 5, text: "ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ", audio: 'audio/surahs/114005.mp3' },
      { number: 6, text: "مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ", audio: 'audio/surahs/114006.mp3' },
    ],
  },
  {
    id: 'surah-108',
    number: 108,
    name: "الكوثر",
    ayahs: [
      { number: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ", audio: 'audio/surahs/108001.mp3' },
      { number: 2, text: "فَصَلِّ لِرَبِّكَ وَٱنْحَرْ", audio: 'audio/surahs/108002.mp3' },
      { number: 3, text: "إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ", audio: 'audio/surahs/108003.mp3' },
    ],
  },
  {
    id: 'surah-110',
    number: 110,
    name: "النصر",
    ayahs: [
      { number: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", audio: 'audio/surahs/110001.mp3' },
      { number: 2, text: "وَرَأَيْتَ ٱلنَّاسَ يَدْخُلُونَ فِى دِينِ ٱللَّهِ أَفْوَاجًۭا", audio: 'audio/surahs/110002.mp3' },
      { number: 3, text: "فَسَبِّحْ بِحَمْدِ رَبِّكَ وَٱسْتَغْفِرْهُ ۚ إِنَّهُۥ كَانَ تَوَّابًۢا", audio: 'audio/surahs/110003.mp3' },
    ],
  },
];

export const SURAH_SOURCE_NOTE = 'نص السور من مصحف المدينة برسم عثماني (مشروع تنزيل)، والصوت تلاوة الشيخ محمود خليل الحصري (المصحف المعلّم).';
