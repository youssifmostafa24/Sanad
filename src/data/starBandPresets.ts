export interface HadithPreset {
  id: string;
  hadithText: string;
  source: string;
}

/**
 * Verified Hadiths about the virtue of the Quran:
 * • "خيركم من تعلّم القرآن وعلّمه" — رواه البخاري
 * • "الماهر بالقرآن مع السفرة الكرام البررة" — متفق عليه
 * • "من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها" — رواه الترمذي
 * • "اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعًا لأصحابه" — رواه مسلم
 */
export const HADITH_PRESETS: HadithPreset[] = [
  {
    id: 'hadith-1',
    hadithText: 'خيركم من تعلّم القرآن وعلّمه',
    source: 'رواه البخاري',
  },
  {
    id: 'hadith-2',
    hadithText: 'الماهر بالقرآن مع السفرة الكرام البررة',
    source: 'متفق عليه',
  },
  {
    id: 'hadith-3',
    hadithText: 'من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها',
    source: 'رواه الترمذي',
  },
  {
    id: 'hadith-4',
    hadithText: 'اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعًا لأصحابه',
    source: 'رواه مسلم',
  },
];

// Alias for backwards compatibility with existing UI components
export type StarTier = 'high' | 'mid' | 'low';

export interface StarBandPreset {
  id: string;
  text: string;
  source?: string;
  tier: StarTier;
  wordCount: number;
}

export const STAR_BAND_PRESETS: StarBandPreset[] = HADITH_PRESETS.map((h, i) => ({
  id: h.id,
  text: h.hadithText,
  source: h.source,
  tier: 'high',
  wordCount: h.hadithText.split(/\s+/).length,
}));

/**
 * Stable hash to auto-pick one hadith per week card (kept stable for that week)
 */
export function getDefaultHadithForWeek(seed: string): HadithPreset {
  if (!seed) return HADITH_PRESETS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const idx = hash % HADITH_PRESETS.length;
  return HADITH_PRESETS[idx];
}

/**
 * Returns default title (Arabic hadith) for the star band card
 */
export function getDefaultMotivationalTitle(
  _stars?: number,
  seed: string = 'default'
): string {
  const preset = getDefaultHadithForWeek(seed);
  return `${preset.hadithText} — ${preset.source}`;
}

export function getTierForStars(stars: number): StarTier {
  if (stars >= 4.5) return 'high';
  if (stars >= 2.5) return 'mid';
  return 'low';
}

export function getTierLabel(tier: StarTier): string {
  switch (tier) {
    case 'high':
      return 'حديث نبوي شريف';
    case 'mid':
      return 'حديث نبوي شريف';
    case 'low':
      return 'حديث نبوي شريف';
  }
}
