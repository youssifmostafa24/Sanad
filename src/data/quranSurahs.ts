import { SurahMemorizationStatus } from '../types';

export interface QuranSurah {
  number: number;
  name: string;
  arabicName: string;
  ayahCount: number;
  startPage: number;
  juz: number;
}

export interface SurahStatusMeta {
  value: SurahMemorizationStatus;
  label: string;
  shortLabel: string;
  bgColor: string;
  textColor: string;
}

export const SURAH_STATUS_OPTIONS: SurahStatusMeta[] = [
  {
    value: 'not_memorized',
    label: 'Not Memorized',
    shortLabel: 'Not Memorized',
    bgColor: '#94A3B8',
    textColor: '#1F2A3D',
  },
  {
    value: 'in_progress',
    label: 'New Memorization (In progress)',
    shortLabel: 'In progress',
    bgColor: '#EE7AF2',
    textColor: '#1F2A3D',
  },
  {
    value: 'strong',
    label: 'Memorized and reviewed (strong)',
    shortLabel: 'strong',
    bgColor: '#82CF85',
    textColor: '#1F2A3D',
  },
  {
    value: 'medium',
    label: 'Memorized and reviewed (medium)',
    shortLabel: 'medium',
    bgColor: '#FBB469',
    textColor: '#1F2A3D',
  },
  {
    value: 'weak',
    label: 'Memorized and reviewed (weak)',
    shortLabel: 'weak',
    bgColor: '#FF8577',
    textColor: '#1F2A3D',
  },
  {
    value: 'forgot',
    label: 'Memorized - Forgot - Review Again',
    shortLabel: 'Forgot',
    bgColor: '#6BA4F8',
    textColor: '#1F2A3D',
  },
];

export function getSurahStatusMeta(status?: SurahMemorizationStatus | string | null): SurahStatusMeta {
  return (
    SURAH_STATUS_OPTIONS.find((s) => s.value === status) || SURAH_STATUS_OPTIONS[0]
  );
}

export const QURAN_SURAHS: QuranSurah[] = [
  { number: 1, name: 'Al-Fatihah', arabicName: 'الفاتحة', ayahCount: 7, startPage: 1, juz: 1 },
  { number: 2, name: 'Al-Baqarah', arabicName: 'البقرة', ayahCount: 286, startPage: 2, juz: 1 },
  { number: 3, name: "Ali 'Imran", arabicName: 'آل عمران', ayahCount: 200, startPage: 50, juz: 3 },
  { number: 4, name: "An-Nisa'", arabicName: 'النساء', ayahCount: 176, startPage: 77, juz: 4 },
  { number: 5, name: "Al-Ma'idah", arabicName: 'المائدة', ayahCount: 120, startPage: 106, juz: 6 },
  { number: 6, name: "Al-An'am", arabicName: 'الأنعام', ayahCount: 165, startPage: 128, juz: 7 },
  { number: 7, name: "Al-A'raf", arabicName: 'الأعراف', ayahCount: 206, startPage: 151, juz: 8 },
  { number: 8, name: 'Al-Anfal', arabicName: 'الأنفال', ayahCount: 75, startPage: 177, juz: 9 },
  { number: 9, name: 'At-Tawbah', arabicName: 'التوبة', ayahCount: 129, startPage: 187, juz: 10 },
  { number: 10, name: 'Yunus', arabicName: 'يونس', ayahCount: 109, startPage: 208, juz: 11 },
  { number: 11, name: 'Hud', arabicName: 'هود', ayahCount: 123, startPage: 221, juz: 11 },
  { number: 12, name: 'Yusuf', arabicName: 'يوسف', ayahCount: 111, startPage: 235, juz: 12 },
  { number: 13, name: "Ar-Ra'd", arabicName: 'الرعد', ayahCount: 43, startPage: 249, juz: 13 },
  { number: 14, name: 'Ibrahim', arabicName: 'إبراهيم', ayahCount: 52, startPage: 255, juz: 13 },
  { number: 15, name: 'Al-Hijr', arabicName: 'الحجر', ayahCount: 99, startPage: 262, juz: 14 },
  { number: 16, name: 'An-Nahl', arabicName: 'النحل', ayahCount: 128, startPage: 267, juz: 14 },
  { number: 17, name: "Al-Isra'", arabicName: 'الإسراء', ayahCount: 111, startPage: 282, juz: 15 },
  { number: 18, name: 'Al-Kahf', arabicName: 'الكهف', ayahCount: 110, startPage: 293, juz: 15 },
  { number: 19, name: 'Maryam', arabicName: 'مريم', ayahCount: 98, startPage: 305, juz: 16 },
  { number: 20, name: 'Taha', arabicName: 'طه', ayahCount: 135, startPage: 312, juz: 16 },
  { number: 21, name: "Al-Anbiya'", arabicName: 'الأنبياء', ayahCount: 112, startPage: 322, juz: 17 },
  { number: 22, name: 'Al-Hajj', arabicName: 'الحج', ayahCount: 78, startPage: 332, juz: 17 },
  { number: 23, name: "Al-Mu'minun", arabicName: 'المؤمنون', ayahCount: 118, startPage: 342, juz: 18 },
  { number: 24, name: 'An-Nur', arabicName: 'النور', ayahCount: 64, startPage: 350, juz: 18 },
  { number: 25, name: 'Al-Furqan', arabicName: 'الفرقان', ayahCount: 77, startPage: 359, juz: 18 },
  { number: 26, name: "Ash-Shu'ara'", arabicName: 'الشعراء', ayahCount: 227, startPage: 367, juz: 19 },
  { number: 27, name: 'An-Naml', arabicName: 'النمل', ayahCount: 93, startPage: 377, juz: 19 },
  { number: 28, name: 'Al-Qasas', arabicName: 'القصص', ayahCount: 88, startPage: 385, juz: 20 },
  { number: 29, name: "Al-'Ankabut", arabicName: 'العنكبوت', ayahCount: 69, startPage: 396, juz: 20 },
  { number: 30, name: 'Ar-Rum', arabicName: 'الروم', ayahCount: 60, startPage: 404, juz: 21 },
  { number: 31, name: 'Luqman', arabicName: 'لقمان', ayahCount: 34, startPage: 411, juz: 21 },
  { number: 32, name: 'As-Sajdah', arabicName: 'السجدة', ayahCount: 30, startPage: 415, juz: 21 },
  { number: 33, name: 'Al-Ahzab', arabicName: 'الأحزاب', ayahCount: 73, startPage: 418, juz: 21 },
  { number: 34, name: "Saba'", arabicName: 'سبأ', ayahCount: 54, startPage: 428, juz: 22 },
  { number: 35, name: 'Fatir', arabicName: 'فاطر', ayahCount: 45, startPage: 434, juz: 22 },
  { number: 36, name: 'Ya-Sin', arabicName: 'يس', ayahCount: 83, startPage: 440, juz: 22 },
  { number: 37, name: 'As-Saffat', arabicName: 'الصافات', ayahCount: 182, startPage: 446, juz: 23 },
  { number: 38, name: 'Sad', arabicName: 'ص', ayahCount: 88, startPage: 453, juz: 23 },
  { number: 39, name: 'Az-Zumar', arabicName: 'الزمر', ayahCount: 75, startPage: 458, juz: 23 },
  { number: 40, name: 'Ghafir', arabicName: 'غافر', ayahCount: 85, startPage: 467, juz: 24 },
  { number: 41, name: 'Fussilat', arabicName: 'فصلت', ayahCount: 54, startPage: 477, juz: 24 },
  { number: 42, name: 'Ash-Shura', arabicName: 'الشورى', ayahCount: 53, startPage: 483, juz: 25 },
  { number: 43, name: 'Az-Zukhruf', arabicName: 'الزخرف', ayahCount: 89, startPage: 489, juz: 25 },
  { number: 44, name: 'Ad-Dukhan', arabicName: 'الدخان', ayahCount: 59, startPage: 496, juz: 25 },
  { number: 45, name: 'Al-Jathiyah', arabicName: 'الجاثية', ayahCount: 37, startPage: 499, juz: 25 },
  { number: 46, name: 'Al-Ahqaf', arabicName: 'الأحقاف', ayahCount: 35, startPage: 502, juz: 26 },
  { number: 47, name: 'Muhammad', arabicName: 'محمد', ayahCount: 38, startPage: 507, juz: 26 },
  { number: 48, name: 'Al-Fath', arabicName: 'الفتح', ayahCount: 29, startPage: 511, juz: 26 },
  { number: 49, name: 'Al-Hujurat', arabicName: 'الحجرات', ayahCount: 18, startPage: 515, juz: 26 },
  { number: 50, name: 'Qaf', arabicName: 'ق', ayahCount: 45, startPage: 518, juz: 26 },
  { number: 51, name: 'Adh-Dhariyat', arabicName: 'الذاريات', ayahCount: 60, startPage: 520, juz: 26 },
  { number: 52, name: 'At-Tur', arabicName: 'الطور', ayahCount: 49, startPage: 523, juz: 27 },
  { number: 53, name: 'An-Najm', arabicName: 'النجم', ayahCount: 62, startPage: 526, juz: 27 },
  { number: 54, name: 'Al-Qamar', arabicName: 'القمر', ayahCount: 55, startPage: 528, juz: 27 },
  { number: 55, name: 'Ar-Rahman', arabicName: 'الرحمن', ayahCount: 78, startPage: 531, juz: 27 },
  { number: 56, name: "Al-Waqi'ah", arabicName: 'الواقعة', ayahCount: 96, startPage: 534, juz: 27 },
  { number: 57, name: 'Al-Hadid', arabicName: 'الحديد', ayahCount: 29, startPage: 537, juz: 27 },
  { number: 58, name: 'Al-Mujadila', arabicName: 'المجادلة', ayahCount: 22, startPage: 542, juz: 28 },
  { number: 59, name: 'Al-Hashr', arabicName: 'الحشر', ayahCount: 24, startPage: 545, juz: 28 },
  { number: 60, name: 'Al-Mumtahanah', arabicName: 'الممتحنة', ayahCount: 13, startPage: 549, juz: 28 },
  { number: 61, name: 'As-Saff', arabicName: 'الصف', ayahCount: 14, startPage: 551, juz: 28 },
  { number: 62, name: "Al-Jumu'ah", arabicName: 'الجمعة', ayahCount: 11, startPage: 553, juz: 28 },
  { number: 63, name: 'Al-Munafiqun', arabicName: 'المنافقون', ayahCount: 11, startPage: 554, juz: 28 },
  { number: 64, name: 'At-Taghabun', arabicName: 'التغابن', ayahCount: 18, startPage: 556, juz: 28 },
  { number: 65, name: 'At-Talaq', arabicName: 'الطلاق', ayahCount: 12, startPage: 558, juz: 28 },
  { number: 66, name: 'At-Tahrim', arabicName: 'التحريم', ayahCount: 12, startPage: 560, juz: 28 },
  { number: 67, name: 'Al-Mulk', arabicName: 'الملك', ayahCount: 30, startPage: 562, juz: 29 },
  { number: 68, name: 'Al-Qalam', arabicName: 'القلم', ayahCount: 52, startPage: 564, juz: 29 },
  { number: 69, name: 'Al-Haqqah', arabicName: 'الحاقة', ayahCount: 52, startPage: 566, juz: 29 },
  { number: 70, name: "Al-Ma'arij", arabicName: 'المعارج', ayahCount: 44, startPage: 568, juz: 29 },
  { number: 71, name: 'Nuh', arabicName: 'نوح', ayahCount: 28, startPage: 570, juz: 29 },
  { number: 72, name: 'Al-Jinn', arabicName: 'الجن', ayahCount: 28, startPage: 572, juz: 29 },
  { number: 73, name: 'Al-Muzzammil', arabicName: 'المزمل', ayahCount: 20, startPage: 574, juz: 29 },
  { number: 74, name: 'Al-Muddaththir', arabicName: 'المدثر', ayahCount: 56, startPage: 575, juz: 29 },
  { number: 75, name: 'Al-Qiyamah', arabicName: 'القيامة', ayahCount: 40, startPage: 577, juz: 29 },
  { number: 76, name: 'Al-Insan', arabicName: 'الإنسان', ayahCount: 31, startPage: 578, juz: 29 },
  { number: 77, name: 'Al-Mursalat', arabicName: 'المرسلات', ayahCount: 50, startPage: 580, juz: 29 },
  { number: 78, name: 'An-Naba', arabicName: 'النبأ', ayahCount: 40, startPage: 582, juz: 30 },
  { number: 79, name: "An-Nazi'at", arabicName: 'النازعات', ayahCount: 46, startPage: 583, juz: 30 },
  { number: 80, name: "'Abasa", arabicName: 'عبس', ayahCount: 42, startPage: 585, juz: 30 },
  { number: 81, name: 'At-Takwir', arabicName: 'التكوير', ayahCount: 29, startPage: 586, juz: 30 },
  { number: 82, name: 'Al-Infitar', arabicName: 'الانفطار', ayahCount: 19, startPage: 587, juz: 30 },
  { number: 83, name: 'Al-Mutaffifin', arabicName: 'المطففين', ayahCount: 36, startPage: 587, juz: 30 },
  { number: 84, name: 'Al-Inshiqaq', arabicName: 'الانشقاق', ayahCount: 25, startPage: 589, juz: 30 },
  { number: 85, name: 'Al-Buruj', arabicName: 'البروج', ayahCount: 22, startPage: 590, juz: 30 },
  { number: 86, name: 'At-Tariq', arabicName: 'الطارق', ayahCount: 17, startPage: 591, juz: 30 },
  { number: 87, name: "Al-A'la", arabicName: 'الأعلى', ayahCount: 19, startPage: 591, juz: 30 },
  { number: 88, name: 'Al-Ghashiyah', arabicName: 'الغاشية', ayahCount: 26, startPage: 592, juz: 30 },
  { number: 89, name: 'Al-Fajr', arabicName: 'الفجر', ayahCount: 30, startPage: 593, juz: 30 },
  { number: 90, name: 'Al-Balad', arabicName: 'البلد', ayahCount: 20, startPage: 594, juz: 30 },
  { number: 91, name: 'Ash-Shams', arabicName: 'الشمس', ayahCount: 15, startPage: 595, juz: 30 },
  { number: 92, name: 'Al-Layl', arabicName: 'الليل', ayahCount: 21, startPage: 595, juz: 30 },
  { number: 93, name: 'Ad-Duha', arabicName: 'الضحى', ayahCount: 11, startPage: 596, juz: 30 },
  { number: 94, name: 'Ash-Sharh', arabicName: 'الشرح', ayahCount: 8, startPage: 596, juz: 30 },
  { number: 95, name: 'At-Tin', arabicName: 'التين', ayahCount: 8, startPage: 597, juz: 30 },
  { number: 96, name: "Al-'Alaq", arabicName: 'العلق', ayahCount: 19, startPage: 597, juz: 30 },
  { number: 97, name: 'Al-Qadr', arabicName: 'القدر', ayahCount: 5, startPage: 598, juz: 30 },
  { number: 98, name: 'Al-Bayyinah', arabicName: 'البينة', ayahCount: 8, startPage: 598, juz: 30 },
  { number: 99, name: 'Az-Zalzalah', arabicName: 'الزلزلة', ayahCount: 8, startPage: 599, juz: 30 },
  { number: 100, name: "Al-'Adiyat", arabicName: 'العاديات', ayahCount: 11, startPage: 599, juz: 30 },
  { number: 101, name: "Al-Qari'ah", arabicName: 'القارعة', ayahCount: 11, startPage: 600, juz: 30 },
  { number: 102, name: 'At-Takathur', arabicName: 'التكاثر', ayahCount: 8, startPage: 600, juz: 30 },
  { number: 103, name: "Al-'Asr", arabicName: 'العصر', ayahCount: 3, startPage: 601, juz: 30 },
  { number: 104, name: 'Al-Humazah', arabicName: 'الهمزة', ayahCount: 9, startPage: 601, juz: 30 },
  { number: 105, name: 'Al-Fil', arabicName: 'الفيل', ayahCount: 5, startPage: 601, juz: 30 },
  { number: 106, name: 'Quraysh', arabicName: 'قريش', ayahCount: 4, startPage: 602, juz: 30 },
  { number: 107, name: "Al-Ma'un", arabicName: 'الماعون', ayahCount: 7, startPage: 602, juz: 30 },
  { number: 108, name: 'Al-Kawthar', arabicName: 'الكوثر', ayahCount: 3, startPage: 602, juz: 30 },
  { number: 109, name: 'Al-Kafirun', arabicName: 'الكافرون', ayahCount: 6, startPage: 603, juz: 30 },
  { number: 110, name: 'An-Nasr', arabicName: 'النصر', ayahCount: 3, startPage: 603, juz: 30 },
  { number: 111, name: 'Al-Masad', arabicName: 'المسد', ayahCount: 5, startPage: 603, juz: 30 },
  { number: 112, name: 'Al-Ikhlas', arabicName: 'الإخلاص', ayahCount: 4, startPage: 604, juz: 30 },
  { number: 113, name: 'Al-Falaq', arabicName: 'الفلق', ayahCount: 5, startPage: 604, juz: 30 },
  { number: 114, name: 'An-Nas', arabicName: 'الناس', ayahCount: 6, startPage: 604, juz: 30 },
];

/**
 * Convert Western standard digits (0-9) to Eastern Arabic-Indic digits (٠-٩)
 */
export function toArabicIndicDigits(num: number | string): string {
  if (num === null || num === undefined) return '';
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/[0-9]/g, (d) => arabicDigits[Number(d)]);
}

/**
 * Convert eastern Arabic numerals (١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ٠) and Persian numerals to Western standard numerals (1 2 3 4 5 6 7 8 9 0)
 */
export function convertEasternNumerals(str: string): string {
  if (!str) return '';
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const persianNumerals = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  return str
    .replace(/[٠-٩]/g, (w) => String(arabicNumerals.indexOf(w)))
    .replace(/[۰-۹]/g, (w) => String(persianNumerals.indexOf(w)));
}

/**
 * Normalizes Arabic text for flexible matching:
 * - strips tashkeel (harakat)
 * - normalizes alef variants (أ, إ, آ -> ا)
 * - normalizes taa marbuta / haa (ة -> ه)
 * - normalizes alif maqsura (ى -> ي)
 * - strips "سورة" / "سوره" prefix
 */
export function normalizeArabicName(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u064B-\u065F\u0670\u200E\u200F]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^(سورة\s*|سوره\s*)/, '')
    .replace(/[()]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Finds a Quran Surah by number, arabicName, or english name with flexible Arabic normalization
 */
export function findSurah(nameOrNum: string | number): QuranSurah | undefined {
  if (typeof nameOrNum === 'number') {
    return QURAN_SURAHS.find((s) => s.number === nameOrNum);
  }
  const clean = normalizeArabicName(nameOrNum);
  return QURAN_SURAHS.find((s) => {
    const sNorm = normalizeArabicName(s.arabicName);
    return sNorm === clean || s.name.toLowerCase() === clean;
  });
}

/**
 * Format homework text according to the required specification:
 * e.g., مريم 35–1
 * When fromAyah is 1 and toAyah reaches the end of the Surah, it writes "كاملة":
 * Natural Arabic reading order: [Surah Name] [كاملة] (e.g., الواقعة كاملة)
 * Parentheses are removed to save horizontal space while keeping the dash between numbers.
 */
export function formatQuranHomework(
  surahArabicName: string,
  fromAyah: number,
  toAyah: number,
  surahTotalAyahs?: number
): string {
  // Find surah total ayahs if not provided
  let total = surahTotalAyahs;
  let cleanSurah = surahArabicName.replace(/[\u200E\u200F]/g, '').replace(/^(سورة\s*|سوره\s*)/, '').replace(/[()]/g, '').trim();

  const found = findSurah(surahArabicName);
  if (found) {
    cleanSurah = found.arabicName;
    total = found.ayahCount;
  }

  const minAyah = Math.min(fromAyah, toAyah);
  const maxAyah = Math.max(fromAyah, toAyah);

  // When fromAyah is 1 and toAyah is the end of the Surah: always write "[Surah] كاملة"
  if (minAyah === 1 && total && maxAyah >= total) {
    return `${cleanSurah} كاملة`;
  }

  if (minAyah === maxAyah) {
    return `${cleanSurah} ${minAyah}`;
  }
  return `${cleanSurah} ${maxAyah}–${minAyah}`;
}

/**
 * Parse an existing homework string back to Surah and Ayah range
 * Supports both numeric ranges with/without parentheses e.g. "مريم 35–1", "مريم ( 35–1 )"
 * and "كاملة" / "end-1" / "1-end"
 */
export function parseQuranHomework(text: string): {
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
} | null {
  if (!text) return null;
  const clean = convertEasternNumerals(text).replace(/[\u200E\u200F]/g, '').trim();

  // 1. Check for كاملة / كامله or end-1 or 1-end or end ⬅ 1 format
  const isFullSurahPattern = /(?:^|\s|\()(?:كامل[ةه]|full(?:\s*surah)?|[1١]\s*[-–—⬅←]\s*end|end\s*[-–—⬅←]\s*[1١])(?:\s*|\)|$)/i;
  if (isFullSurahPattern.test(clean)) {
    const rawName = clean
      .replace(/(?:^|\s|\()(?:كامل[ةه]|full(?:\s*surah)?|[1١]\s*[-–—⬅←]\s*end|end\s*[-–—⬅←]\s*[1١])(?:\s*|\)|$)/gi, ' ')
      .replace(/[()]/g, ' ')
      .trim();
    const found = findSurah(rawName);
    if (found) {
      return {
        surahNumber: found.number,
        fromAyah: 1,
        toAyah: found.ayahCount,
      };
    }
  }

  // 2. Numeric format: matches both with and without parentheses, Surah first or range first
  // Examples: "مريم 98–60", "مريم 98 ⬅ 60", "( 98-60 ) مريم", "98-60 مريم", "مريم 35", "الكهف من 1 إلى 20"
  let numRawName = '';
  let raw1 = 1;
  let raw2 = 1;

  // Case A: Surah first, then range/ayah
  const matchA = clean.match(/^([^\d()]+?)\s*(?:(?:من\s+)?(\d+)\s*(?:[-–—⬅←]|الى|إلى|الي|لـ|ل|حتى|حتي)\s*(\d+)|(?:\(\s*)?(\d+)(?:\s*\))?)(?:\s*\))?$/i);
  // Case B: Range/ayah first, then Surah
  const matchB = clean.match(/^(?:(?:\(\s*)?(?:من\s+)?(\d+)\s*(?:[-–—⬅←]|الى|إلى|الي|لـ|ل|حتى|حتي)\s*(\d+)|\(?\s*(\d+)\s*\)?)\s*([^\d()]+)$/i);

  if (matchA) {
    numRawName = matchA[1].replace(/[()]/g, '').trim();
    raw1 = matchA[2] ? parseInt(matchA[2], 10) : parseInt(matchA[4], 10);
    raw2 = matchA[3] ? parseInt(matchA[3], 10) : raw1;
  } else if (matchB) {
    numRawName = matchB[4].replace(/[()]/g, '').trim();
    raw1 = matchB[1] ? parseInt(matchB[1], 10) : parseInt(matchB[3], 10);
    raw2 = matchB[2] ? parseInt(matchB[2], 10) : raw1;
  } else {
    return null;
  }

  const found = findSurah(numRawName);
  if (!found) return null;

  const from = Math.min(raw1, raw2);
  const to = Math.max(raw1, raw2);

  return {
    surahNumber: found.number,
    fromAyah: Math.min(Math.max(1, from), found.ayahCount),
    toAyah: Math.min(Math.max(from, to), found.ayahCount),
  };
}

/**
 * Normalizes any homework text so that:
 * - Parentheses are removed to save horizontal space
 * - A dash is preserved between numbers
 * - Full-surah homework displays correctly in natural Arabic reading order as "[Surah] كاملة" (e.g. الواقعة كاملة)
 * - Converts any Eastern Arabic digits to standard digits
 * - Swaps smaller and larger number so larger number is displayed in place of the smaller number.
 */
export function normalizeQuranHomeworkText(text: string): string {
  if (!text || typeof text !== 'string') return text;
  const clean = convertEasternNumerals(text).replace(/[\u200E\u200F]/g, '').trim();
  const parsed = parseQuranHomework(clean);
  if (!parsed) {
    // If not directly parsed as a Quran surah, check if it contains a surah name + كاملة
    const isFull = /(?:^|\s|\()(?:كامل[ةه]|full(?:\s*surah)?|[1١]\s*[-–—⬅←]\s*end|end\s*[-–—⬅←]\s*[1١])(?:\s*|\)|$)/i;
    if (isFull.test(clean)) {
      const stripped = clean.replace(/(?:^|\s|\()(?:كامل[ةه]|full(?:\s*surah)?|[1١]\s*[-–—⬅←]\s*end|end\s*[-–—⬅←]\s*[1١])(?:\s*|\)|$)/gi, ' ').trim();
      const s = findSurah(stripped);
      if (s) {
        return `${s.arabicName} كاملة`;
      }
    }
    // Strip parentheses surrounding numbers
    return clean.replace(/\(\s*([0-9endENDكاملة]+(?:\s*[-–]\s*[0-9endENDكاملة]+)?)\s*\)/g, '$1').replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
  }

  const surah = QURAN_SURAHS.find((s) => s.number === parsed.surahNumber);
  if (!surah) return clean.replace(/[()]/g, '').trim();

  const minAyah = Math.min(parsed.fromAyah, parsed.toAyah);
  const maxAyah = Math.max(parsed.fromAyah, parsed.toAyah);

  if (minAyah === 1 && maxAyah >= surah.ayahCount) {
    return `${surah.arabicName} كاملة`;
  }

  if (minAyah === maxAyah) {
    return `${surah.arabicName} ${minAyah}`;
  }
  return `${surah.arabicName} ${maxAyah}–${minAyah}`;
}

export interface ParsedHomeworkDisplay {
  surahName: string;
  ayahRange: string;
  isFullSurah?: boolean;
}

/**
 * Extracts the surah name and ayah range for bulletproof visual rendering:
 * - When full surah is assigned, flags isFullSurah and provides ayahRange as "كاملة"
 * - Numeric range: larger number first, then dash, then smaller number
 * - Surah name cleanly isolated
 */
export function parseHomeworkDisplay(text: string): ParsedHomeworkDisplay | null {
  if (!text || typeof text !== 'string') return null;
  const clean = convertEasternNumerals(text).replace(/[\u200E\u200F]/g, '').trim();
  if (!clean) return null;

  // First check if parseQuranHomework identifies this as a valid surah assignment
  const parsed = parseQuranHomework(clean);
  if (parsed) {
    const surah = QURAN_SURAHS.find((s) => s.number === parsed.surahNumber);
    if (surah) {
      const min = Math.min(parsed.fromAyah, parsed.toAyah);
      const max = Math.max(parsed.fromAyah, parsed.toAyah);
      if (min === 1 && max >= surah.ayahCount) {
        return {
          surahName: surah.arabicName,
          ayahRange: 'كاملة',
          isFullSurah: true,
        };
      }
      if (min === max) {
        return {
          surahName: surah.arabicName,
          ayahRange: `${min}`,
          isFullSurah: false,
        };
      }
      if (min > 1 && max >= surah.ayahCount) {
        return {
          surahName: surah.arabicName,
          ayahRange: `${min}-End`,
          isFullSurah: false,
        };
      }
      return {
        surahName: surah.arabicName,
        ayahRange: `${min}-${max}`,
        isFullSurah: false,
      };
    }
  }

  // Helper to format numeric range in ascending order: strictly min-max without parentheses
  const formatRangePart = (rawPart: string, surah?: QuranSurah): string => {
    const p = convertEasternNumerals(rawPart).replace(/[()]/g, '').trim();
    if (
      /^[1١]\s*[-–—⬅←]\s*end$/i.test(p) ||
      /^end\s*[-–—⬅←]\s*[1١]$/i.test(p) ||
      /^كامل[ةه]$/i.test(p) ||
      /^full(?:\s*surah)?$/i.test(p)
    ) {
      return 'كاملة';
    }
    const endRangeMatch = p.match(/^([0-9]+)\s*[-–—⬅←]\s*end$/i) || p.match(/^end\s*[-–—⬅←]\s*([0-9]+)$/i);
    if (endRangeMatch) {
      const startNum = parseInt(endRangeMatch[1], 10);
      if (startNum === 1) return 'كاملة';
      return `${startNum}-End`;
    }
    const numMatch = p.match(/^([0-9]+)\s*(?:[-–—⬅←]|الى|إلى|الي|لـ|ل|حتى|حتي)\s*([0-9]+)$/);
    if (numMatch) {
      const n1 = parseInt(numMatch[1], 10);
      const n2 = parseInt(numMatch[2], 10);
      if (n1 !== n2) {
        const min = Math.min(n1, n2);
        const max = Math.max(n1, n2);
        if (surah) {
          if (min === 1 && max >= surah.ayahCount) return 'كاملة';
          if (min > 1 && max >= surah.ayahCount) return `${min}-End`;
        }
        return `${min}-${max}`;
      }
    }
    return p;
  };

  // Case 1: Surah followed by ( range ) e.g. "الكهف ( كاملة )" or "الكهف ( 10–1 )"
  const m1 = clean.match(/^([^\d()]+?)\s*\(\s*(.+?)\s*\)$/);
  if (m1) {
    const part1 = m1[1].replace(/[()]/g, '').trim();
    const part2 = m1[2].trim();
    const surah = findSurah(part1);
    const formatted = formatRangePart(part2, surah);
    return {
      surahName: surah ? surah.arabicName : part1,
      ayahRange: formatted,
      isFullSurah: formatted === 'كاملة',
    };
  }

  // Case 2: ( range ) followed by Surah e.g. "( كاملة ) الكهف" or "( 10–1 ) الكهف"
  const m2 = clean.match(/^\(\s*(.+?)\s*\)\s*([^\d()]+)$/);
  if (m2) {
    const part1 = m2[1].trim();
    const part2 = m2[2].replace(/[()]/g, '').trim();
    const surah = findSurah(part2);
    const formatted = formatRangePart(part1, surah);
    return {
      surahName: surah ? surah.arabicName : part2,
      ayahRange: formatted,
      isFullSurah: formatted === 'كاملة',
    };
  }

  // Case 3: Surah followed by numbers / keywords without parentheses e.g. "الكهف 10–1", "الكهف كاملة"
  const m3 = clean.match(/^([^\d()]+?)\s+([0-9]+(?:\s*[-–—⬅←]\s*(?:[0-9]+|end))?|end(?:[-–—⬅←][0-9]+)?|كامل[ةه]|full(?:\s*surah)?)$/i);
  if (m3) {
    const part1 = m3[1].replace(/[()]/g, '').trim();
    const surah = findSurah(part1);
    const part2 = formatRangePart(m3[2].trim(), surah);
    return {
      surahName: surah ? surah.arabicName : part1,
      ayahRange: part2,
      isFullSurah: part2 === 'كاملة',
    };
  }

  // Case 4: Numbers / keywords followed by Surah without parentheses e.g. "10–1 الكهف", "كاملة الكهف"
  const m4 = clean.match(/^([0-9]+(?:\s*[-–—⬅←]\s*(?:[0-9]+|end))?|end(?:[-–—⬅←][0-9]+)?|كامل[ةه]|full(?:\s*surah)?)\s+([^\d()]+)$/i);
  if (m4) {
    const part2 = m4[2].replace(/[()]/g, '').trim();
    const surah = findSurah(part2);
    const part1 = formatRangePart(m4[1].trim(), surah);
    return {
      surahName: surah ? surah.arabicName : part2,
      ayahRange: part1,
      isFullSurah: part1 === 'كاملة',
    };
  }

  // Case 5: Standalone number range or كاملة without surah e.g. "51-110", "كاملة"
  const m5 = clean.match(/^([0-9]+(?:\s*[-–—⬅←]\s*(?:[0-9]+|end))?|end(?:[-–—⬅←][0-9]+)?|كامل[ةه])$/i);
  if (m5) {
    const formatted = formatRangePart(m5[1].trim());
    return {
      surahName: '',
      ayahRange: formatted,
      isFullSurah: formatted === 'كاملة',
    };
  }

  return null;
}

/**
 * Resolves the Quran surah from a homework string or surah title.
 * Accurately matches arabic names, english names, or parsed homework numbers.
 */
export function getSurahFromHomework(text: string): QuranSurah | undefined {
  if (!text || typeof text !== 'string') return undefined;
  const clean = text.replace(/[\u200E\u200F]/g, '').trim();
  if (!clean) return undefined;

  // 1. Try parsing full homework format (e.g. "الحديد 3-9", "الكهف end-1", etc.)
  const parsed = parseQuranHomework(clean);
  if (parsed) {
    const found = QURAN_SURAHS.find((s) => s.number === parsed.surahNumber);
    if (found) return found;
  }

  // 2. Try parsing display parts (e.g. { surahName, ayahRange })
  const parsedDisplay = parseHomeworkDisplay(clean);
  if (parsedDisplay?.surahName) {
    const found = findSurah(parsedDisplay.surahName);
    if (found) return found;
  }

  // 3. Fallback matching with findSurah
  return findSurah(clean);
}
