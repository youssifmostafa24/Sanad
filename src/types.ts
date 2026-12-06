export type GradeValue = number;

export type SurahMemorizationStatus =
  | 'not_memorized'
  | 'in_progress'
  | 'strong'
  | 'medium'
  | 'weak'
  | 'forgot';

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  hifzText: string;
  hifzGrade: GradeValue | null;
  murajaaText: string;
  murajaaGrade: GradeValue | null;
  thirdText?: string;
  thirdGrade?: GradeValue | null;
  fourthText?: string;
  fourthGrade?: GradeValue | null;
  homeworkCount?: number; // 1, 2, 3, or 4
  onTimeScore?: number | null; // Evaluation for lesson entry punctuality (60-100)
  focusScore?: number | null; // Evaluation for lesson focus/attention percentage (e.g. 60-100)
}

export interface ManualWeeklyStars {
  weekEndDate: string; // YYYY-MM-DD (the Thursday/Friday that ends the week)
  stars: number; // 0 to 5
  disabledAuto?: boolean; // When true, automatic star calculation is disabled
  title?: string; // Optional custom title for this specific week
  message?: string; // Optional custom motivational message for this specific week
}

export type StudentTopNavTab = 'homework' | 'reading' | 'progress' | 'videos' | 'notes';

export interface TeacherNote {
  id: string;
  text: string;
  createdAt: string;
  pinned: boolean;
  done: boolean;
}

export interface FocusPoint {
  id: string;
  text: string;
  order: number;
  updatedAt: string;
}

export type VideoCategory = 'Islamic Stories' | 'سيرة' | 'تفسير' | 'قصص قرآني' | 'أخرى';

export interface VideoLesson {
  id: string;
  title: string; // Video title (English YouTube title)
  url: string;
  category?: VideoCategory | string; // نوع الفيديو: سيرة | تفسير | قصص قرآني
  notes?: string;
  createdAt: string;
  sharedStudentIds: string[]; // IDs of students this video is shared with
  watchedByStudentIds: string[]; // IDs of students who marked it as listened/watched
  quizScore?: number | null; // Optional quiz score (0-10) for current student context
  quizScores?: Record<string, number | null>; // Map of studentId -> quiz score (0-10)
}

export interface Student {
  id: string;
  name: string;
  arabicName?: string;
  color: string; // hex, used as avatar/accent
  photoUrl?: string;
  photoPosition?: string; // e.g. "50% 30%" or "center"
  photoZoom?: number; // e.g. 1.0 - 2.0
  entries: Entry[];
  manualWeeklyStars?: ManualWeeklyStars[];
  surahRatings?: Record<number, SurahMemorizationStatus>; // Surah number (1-114) -> status
  attendanceDays?: number[]; // [0, 1, 2, 3, 4, 5, 6] where 0=Sun, 1=Mon, ..., 6=Sat
  tilawaSurah?: number; // Surah number (1-114) for current Tilawa
  tilawaAyah?: number; // Current Ayah number within the selected Surah
  memorizationFocus?: string; // Things student needs to focus on in memorization
  focusPoints?: FocusPoint[]; // Shared focus points list
  motivationalMessage?: string; // Teacher custom motivational message displayed in the weekly star banner
  shareToken?: string; // Revocable security token for student direct link
  visibleTabs?: StudentTopNavTab[]; // Per-student tab visibility configuration
  trackOnTime?: boolean; // Whether to track and display on-time punctuality score (default: true)
  showOnTime?: boolean; // Backwards compatible alias for on-time badge
  showFocusScore?: boolean; // Future feature: whether to display focus/attention percentage on homework slides
  focusScore?: number; // Default session focus percentage
  videoOfDayId?: string; // Optional stored ID for Video of the Day
  videoOfDayDate?: string; // YYYY-MM-DD date when videoOfDayId was picked
  visibleLearnSections?: LearnSection[]; // Per-student learn sub-sections ['videos', 'tajweed']
}

export type LearnSection = 'videos' | 'tajweed';

export type TajweedStatus = 'not_started' | 'learning' | 'mastered';

export interface TajweedTopic {
  id: string;
  title: string;
  subtitle?: string;
  htmlContent?: string;
  createdAt?: string;
}

export type UserRole = 'student' | 'parent' | 'teacher';

export interface AuthState {
  role: UserRole;
  scopedFamilyId?: string; // set only when role === 'parent'
}

export interface Family {
  id: string;
  name: string;
  studentIds: string[];
  attendanceDays?: number[]; // Default attendance days for the family
  displayOrder?: number; // Teacher-controlled display order
  isHidden?: boolean; // Whether family is archived/hidden
  parentPasswordHash?: string; // SHA-256 hash of parent password for this family
}

export type TimeRange = 'week' | 'month' | 'year';

export interface WeekRange {
  startDate: string; // Saturday YYYY-MM-DD
  endDate: string; // Friday YYYY-MM-DD
  starRevealDate: Date; // Saturday 2:00 AM after endDate
}

