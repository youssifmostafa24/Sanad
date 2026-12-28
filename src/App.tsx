import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { Family, Student, Entry, SurahMemorizationStatus, GradeValue, ManualWeeklyStars, AuthState, StudentTopNavTab, FocusPoint, LearnSection } from './types';
import { getMigratedFocusPoints } from './utils/notesUtils';
import { getInitialData } from './data/seedData';
import {
  formatLocalDate,
  parseLocalDate,
  getWeekBounds,
  addDays,
  getNextAttendanceDate,
  generateHomeworkEntryId,
  getWeeklyStarRating,
  isCurrentStudyWeek,
  getWeeklyStarCardTitle,
} from './utils/dateUtils';
import { HomeworkRow } from './components/HomeworkRow';
import { AddHomeworkRow } from './components/AddHomeworkRow';
import { WeeklyStarBand } from './components/WeeklyStarBand';
import { TopNavGridBar } from './components/TopNavGridBar';
import { AppBottomBar } from './components/AppBottomBar';
import { StudentVideosView } from './components/StudentVideosView';
import { LearnView } from './components/LearnView';
import { TeacherPasswordModal } from './components/TeacherPasswordModal';
import { StudentReadingCard } from './components/StudentTopSection';
import { StudentMemorizationSummaryView } from './components/StudentMemorizationSummaryView';
import { StudentFocusNotesView } from './components/StudentFocusNotesView';
import { MonthPickerBottomSheet } from './components/MonthPickerBottomSheet';
import { MainPortal } from './components/MainPortal';
import { StudentAttendanceModal } from './components/StudentAttendanceModal';
import { SurahProgressModal } from './components/SurahProgressModal';
import { StudentSettingsModal } from './components/StudentSettingsModal';
import { VoiceHomeworkModal } from './components/VoiceHomeworkModal';
import { ParentReportModal } from './components/ParentReportModal';
import { getStoredAuthState, setStoredAuthState } from './utils/authUtils';
import { canEdit } from './utils/permissions';
import { normalizeQuranHomeworkText } from './data/quranSurahs';
import { getDefaultMotivationalTitle } from './data/starBandPresets';
import { BookOpen, ArrowDown, ChevronRight, Lock } from 'lucide-react';
import { isSupabaseConfigured } from './lib/supabase';
import {
  fetchAllDataFromSupabase,
  upsertEntryInSupabase,
  deleteEntryInSupabase,
  updateStudentSurahRatingsInSupabase,
  updateStudentTilawaInSupabase,
  updateStudentAttendanceInSupabase,
  updateFamilyAttendanceInSupabase,
  updateFamilyParentPasswordInSupabase,
  updateStudentPhotoInSupabase,
  updateStudentFocusInSupabase,
  saveWeeklyStarSettingsInSupabase,
  subscribeToSupabaseChanges,
  syncAllLocalDataToSupabase,
  updateStudentTrackOnTimeInSupabase,
  updateStudentVisibleTabsInSupabase,
} from './services/supabaseService';

const STORAGE_KEY = 'sanad_homework_data_v5';

export default function App() {
  // Load data from localStorage or seed
  const [data, setData] = useState<{ families: Family[]; students: Student[] }>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.families?.length >= 3 && parsed?.students?.length >= 8) {
          // Sanitize families: exclude any 4th family (e.g. Mostafa/Samah)
          const filteredFamilies = parsed.families
            .filter((fam: Family) => {
              const n = fam.name.toLowerCase();
              return (
                !n.includes('mostafa') &&
                !n.includes('samah') &&
                !n.includes('مصطفى') &&
                !n.includes('مصطفي') &&
                !n.includes('سماح')
              );
            })
            .slice(0, 3)
            .map((fam: Family) => {
              const name = fam.name.replace(/Sulaymn/g, 'Sulayman');
              if (fam.id === 'family-3') {
                return {
                  ...fam,
                  name: 'Hayaa + Yusuf',
                  studentIds: ['student-hayaa', 'student-yusuf'],
                };
              }
              return { ...fam, name };
            });

          const normalizedStudents = parsed.students.map((st: Student) => ({
            ...st,
            name: st.name.replace(/Sulaymn/g, 'Sulayman'),
            entries: (st.entries || []).map((e: Entry) => ({
              ...e,
              hifzText: normalizeQuranHomeworkText(e.hifzText),
              murajaaText: normalizeQuranHomeworkText(e.murajaaText),
            })),
          }));
          return { families: filteredFamilies, students: normalizedStudents };
        }
      }
    } catch {
      // ignore
    }
    return getInitialData();
  });

  // Save to localStorage on changes (always acts as robust local cache)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }, [data]);

  // Supabase Real-time Cloud Synchronization
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let isMounted = true;
    const loadFromSupabase = async () => {
      try {
        const remoteData = await fetchAllDataFromSupabase();
        if (remoteData && isMounted && remoteData.families.length > 0) {
          // When Supabase connects, Supabase is the Single Source of Truth!
          // We cleanly replace local state with remote data.
          // Only if remoteData has 0 entries for a student who has entries locally, we retain them.
          setData((prev) => {
            const mergedStudents = remoteData.students.map((remoteSt) => {
              if (remoteSt.entries && remoteSt.entries.length > 0) {
                // Deduplicate strictly by date: exactly 1 entry per date!
                const dateMap = new Map<string, Entry>();
                remoteSt.entries.forEach((e) => {
                  if (!dateMap.has(e.date)) {
                    dateMap.set(e.date, e);
                  }
                });
                return {
                  ...remoteSt,
                  entries: Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
                };
              }
              return { ...remoteSt, entries: [] };
            });

            return {
              families: remoteData.families,
              students: mergedStudents,
            };
          });
          setIsSupabaseConnected(true);
        }
      } catch (err) {
        console.error('Error loading data from Supabase:', err);
      }
    };

    loadFromSupabase();

    // Subscribe to realtime database changes from other clients/devices
    const unsubscribe = subscribeToSupabaseChanges(async () => {
      try {
        const remoteData = await fetchAllDataFromSupabase();
        if (remoteData && isMounted && remoteData.families.length > 0) {
          setData((prev) => {
            const mergedStudents = remoteData.students.map((remoteSt) => {
              if (remoteSt.entries && remoteSt.entries.length > 0) {
                const dateMap = new Map<string, Entry>();
                remoteSt.entries.forEach((e) => {
                  if (!dateMap.has(e.date)) {
                    dateMap.set(e.date, e);
                  }
                });
                return {
                  ...remoteSt,
                  entries: Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
                };
              }
              return { ...remoteSt, entries: [] };
            });
            return {
              families: remoteData.families,
              students: mergedStudents,
            };
          });
        }
      } catch (err) {
        console.warn('Realtime fetch error:', err);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Helper to match student param flexibly (e.g. 'musab' <-> 'student-musab', 'مصعب')
  const findMatchingStudentId = (paramVal: string, studentList: Student[]): string | null => {
    if (!paramVal) return null;
    const cleanParam = paramVal.trim().toLowerCase();
    const shortParam = cleanParam.replace(/^student-/, '');

    const found = studentList.find((s) => {
      const sId = s.id.toLowerCase();
      const sShortId = sId.replace(/^student-/, '');
      const sName = (s.name || '').toLowerCase().trim();
      const sArabic = (s.arabicName || '').trim();
      return (
        sId === cleanParam ||
        sShortId === shortParam ||
        sName === shortParam ||
        sName === cleanParam ||
        (sArabic && (sArabic === paramVal.trim() || cleanParam.includes(sArabic)))
      );
    });
    return found ? found.id : null;
  };

  // Read URL query parameter for family (?fam=<familyId>) or student (?student=<id> / ?st=<id>)
  // Priority: URL query parameters ALWAYS have higher priority than localStorage!
  const [activeFamilyId, setActiveFamilyId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const studentParam = params.get('student') || params.get('st');
    if (studentParam) {
      const matchedStudentId = findMatchingStudentId(studentParam, data.students);
      if (matchedStudentId) {
        const famWithStudent = data.families.find((f) => f.studentIds.includes(matchedStudentId));
        if (famWithStudent) {
          return famWithStudent.id;
        }
      }
    }
    const famParam = params.get('fam');
    if (famParam) {
      const matchedFam = data.families.find(
        (f) => f.id === famParam || f.id === `family-${famParam}` || f.id.endsWith(famParam)
      );
      if (matchedFam) {
        return matchedFam.id;
      }
    }
    // Check localStorage for returning student/family only if no URL params
    const initialAuth = getStoredAuthState();
    if (initialAuth.role === 'parent' && initialAuth.scopedFamilyId) {
      return initialAuth.scopedFamilyId;
    }
    try {
      const savedFam = localStorage.getItem('sanad_last_family_id');
      if (savedFam && data.families.some((f) => f.id === savedFam)) {
        return savedFam;
      }
    } catch {}
    return data.families[0]?.id || 'family-1';
  });

  // View state: 'portal' vs 'family'
  // Priority 1.3: Returning students land directly on their family page, not the all-families portal.
  const [currentView, setCurrentView] = useState<'portal' | 'family'>(() => {
    const params = new URLSearchParams(window.location.search);
    const hasStudentOrFam = params.get('fam') || params.get('student') || params.get('st');
    if (hasStudentOrFam) return 'family';

    const initialAuth = getStoredAuthState();
    if (initialAuth.role === 'parent') return 'family';

    try {
      const savedStudent = localStorage.getItem('sanad_last_student_id');
      if (savedStudent && data.students.some((s) => s.id === savedStudent)) {
        return 'family';
      }
    } catch {}

    // Only teachers start in the multi-family portal by default
    return initialAuth.role === 'teacher' ? 'portal' : 'family';
  });

  // Role-based auth state: 'teacher' | 'parent' | 'student'
  const [authState, setAuthState] = useState<AuthState>(() => {
    return getStoredAuthState();
  });

  const isTeacher = authState.role === 'teacher';
  // Teacher mode active status (teachers can toggle it on/off; parents have family edit enabled)
  const [teacherModeActive, setTeacherModeActive] = useState<boolean>(true);

  // Modals state
  const [isFamilyAttendanceOpen, setIsFamilyAttendanceOpen] = useState<boolean>(false);
  const [attendanceModalStudentId, setAttendanceModalStudentId] = useState<string | null>(null);
  const [selectedSurahStudent, setSelectedSurahStudent] = useState<Student | null>(null);
  const [settingsStudentId, setSettingsStudentId] = useState<string | null>(null);

  const settingsStudent = useMemo(() => {
    return settingsStudentId ? data.students.find((s) => s.id === settingsStudentId) || null : null;
  }, [data.students, settingsStudentId]);

  const handleLoginSuccess = (newAuth: AuthState) => {
    setAuthState(newAuth);
    setStoredAuthState(newAuth);
    if (newAuth.role === 'teacher') {
      setTeacherModeActive(true);
      setCurrentView('portal');
    } else if (newAuth.role === 'parent' && newAuth.scopedFamilyId) {
      setCurrentView('family');
      const parentFam = data.families.find((f) => f.id === newAuth.scopedFamilyId);
      if (parentFam) {
        setActiveFamilyId(parentFam.id);
        if (parentFam.studentIds[0]) {
          setActiveStudentId(parentFam.studentIds[0]);
        }
      }
    }
  };

  const handleLogout = () => {
    const studentAuth: AuthState = { role: 'student' };
    setAuthState(studentAuth);
    setStoredAuthState(studentAuth);
    setTeacherModeActive(false);
  };

  const handleToggleTeacherMode = () => {
    setTeacherModeActive((prev) => !prev);
  };

  const handleUpdateFamilyParentPassword = (familyId: string, passwordHash?: string) => {
    setData((prev) => ({
      ...prev,
      families: prev.families.map((f) =>
        f.id === familyId ? { ...f, parentPasswordHash: passwordHash } : f
      ),
    }));
    updateFamilyParentPasswordInSupabase(familyId, passwordHash);
  };

  // Slide-out sidebar drawer state for student pages navigation
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);

  // Smart Voice Dictation Modal State
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);

  // Parent Report Modal State (Teacher Mode Only)
  const [isParentReportOpen, setIsParentReportOpen] = useState<boolean>(false);

  // Track last homework edit for the Undo button inside the bottom-right menu
  const [lastUndo, setLastUndo] = useState<{
    label: string;
    studentId: string;
    prevEntry: Entry;
    currentEntryId: string;
  } | null>(null);

  // Header auto-hide on scroll-down, show on scroll-up
  const [headerVisible, setHeaderVisible] = useState<boolean>(true);
  const lastScrollYRef = useRef<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const readingScrollRef = useRef<HTMLDivElement>(null);
  const summaryScrollRef = useRef<HTMLDivElement>(null);
  const focusScrollRef = useRef<HTMLDivElement>(null);

  const activeFamily = useMemo(() => {
    return data.families.find((f) => f.id === activeFamilyId) || data.families[0] || null;
  }, [data.families, activeFamilyId]);

  const canEditCurrentFamily = canEdit(authState, activeFamily?.id);

  // Students available in current view (ordered according to family definition)
  const visibleStudents = useMemo(() => {
    if (!activeFamily) return data.students;
    const famStudents = activeFamily.studentIds
      .map((id) => data.students.find((s) => s.id === id))
      .filter((s): s is Student => Boolean(s));
    return famStudents.length > 0 ? famStudents : data.students;
  }, [data.students, activeFamily]);

  // Active student state - URL parameters ALWAYS take priority over localStorage!
  const [activeStudentId, setActiveStudentId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const studentParam = params.get('student') || params.get('st');
    if (studentParam) {
      const matched = findMatchingStudentId(studentParam, data.students);
      if (matched) return matched;
    }
    try {
      const savedStudent = localStorage.getItem('sanad_last_student_id');
      if (savedStudent && data.students.some((s) => s.id === savedStudent)) {
        return savedStudent;
      }
    } catch {}
    return visibleStudents[0]?.id || data.students[0]?.id || '';
  });

  // Re-synchronize URL params with activeFamily and activeStudent whenever data loads from Supabase
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const studentParam = params.get('student') || params.get('st');
    const famParam = params.get('fam');

    if (studentParam) {
      const matched = findMatchingStudentId(studentParam, data.students);
      if (matched && matched !== activeStudentId) {
        setActiveStudentId(matched);
      }
      if (matched) {
        const famWithStudent = data.families.find((f) => f.studentIds.includes(matched));
        if (famWithStudent && famWithStudent.id !== activeFamilyId) {
          setActiveFamilyId(famWithStudent.id);
        }
      }
    } else if (famParam) {
      const matchedFam = data.families.find(
        (f) => f.id === famParam || f.id === `family-${famParam}` || f.id.endsWith(famParam)
      );
      if (matchedFam && matchedFam.id !== activeFamilyId) {
        setActiveFamilyId(matchedFam.id);
      }
    }
  }, [data.students.length, data.families.length]);

  // Ensure activeStudentId is valid whenever visibleStudents changes
  useEffect(() => {
    if (!visibleStudents.some((s) => s.id === activeStudentId)) {
      if (visibleStudents[0]) {
        setActiveStudentId(visibleStudents[0].id);
      }
    }
  }, [visibleStudents, activeStudentId]);

  const activeStudent = useMemo(() => {
    return data.students.find((s) => s.id === activeStudentId) || data.students[0] || null;
  }, [data.students, activeStudentId]);

  // Navigation from Portal to specific family & student with localStorage persistence
  const handleSelectFamilyAndStudent = (familyId: string, studentId?: string) => {
    setActiveFamilyId(familyId);
    let chosenStudentId = studentId;
    if (!chosenStudentId) {
      const targetFam = data.families.find((f) => f.id === familyId);
      if (targetFam && targetFam.studentIds.length > 0) {
        chosenStudentId = targetFam.studentIds[0];
      }
    }
    if (chosenStudentId) {
      setActiveStudentId(chosenStudentId);
      try {
        localStorage.setItem('sanad_last_student_id', chosenStudentId);
      } catch {}
    }
    try {
      localStorage.setItem('sanad_last_family_id', familyId);
    } catch {}

    setCurrentView('family');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('fam', familyId);
      if (chosenStudentId) url.searchParams.set('student', chosenStudentId);
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  // Return to Main Portal (gated for teachers only)
  const handleOpenPortal = () => {
    if (authState.role !== 'teacher') {
      // Non-teacher / parent: return to their active student page or stay
      return;
    }
    setCurrentView('portal');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('fam');
      url.searchParams.delete('student');
      url.searchParams.delete('st');
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  // Priority 2.1: Reorder or toggle families from teacher mode
  const handleUpdateFamilyOrder = (updatedFamilies: Family[]) => {
    setData((prev) => ({
      ...prev,
      families: updatedFamilies,
    }));
  };

  const handleAddFamily = (name: string) => {
    const newId = `family-${Date.now()}`;
    const newFam: Family = {
      id: newId,
      name: name.trim() || 'New Family',
      studentIds: [],
      displayOrder: data.families.length + 1,
      isHidden: false,
    };
    setData((prev) => ({
      ...prev,
      families: [...prev.families, newFam],
    }));
  };

  const handleAddStudent = (familyId: string, name: string) => {
    const newStudentId = `student-${Date.now()}`;
    const colors = ['#0E5C56', '#B8860B', '#2C3E50', '#8E44AD', '#D35400', '#16A085', '#27AE60'];
    const newStudent: Student = {
      id: newStudentId,
      name: name.trim() || 'New Student',
      color: colors[Math.floor(Math.random() * colors.length)],
      entries: [],
    };
    setData((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      families: prev.families.map((f) =>
        f.id === familyId ? { ...f, studentIds: [...f.studentIds, newStudentId] } : f
      ),
    }));
    setSettingsStudentId(newStudentId);
  };

  // Priority 2.2: Update student share security token
  const handleSaveStudentShareToken = (studentId: string, newToken: string) => {
    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId ? { ...st, shareToken: newToken } : st
      ),
    }));
  };

  // Month Navigation State: Automatically defaults to current month only
  const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const now = new Date();
  const [visibleYearMonth, setVisibleYearMonth] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  }));

  const visibleMonthLabel = useMemo(() => {
    const mName = MONTH_NAMES[visibleYearMonth.month - 1] || 'October';
    return `${mName} ${visibleYearMonth.year}`;
  }, [visibleYearMonth]);

  const visibleMonthPrefix = useMemo(() => {
    return `${visibleYearMonth.year}-${String(visibleYearMonth.month).padStart(2, '0')}`;
  }, [visibleYearMonth]);

  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudentTopNavTab>('homework');
  const [isTeacherPasswordModalOpen, setIsTeacherPasswordModalOpen] = useState<boolean>(false);

  const [notesViewedTrigger, setNotesViewedTrigger] = useState(0);

  const unreadNotesCount = useMemo(() => {
    if (canEditCurrentFamily || !activeStudent) return 0;
    const points = getMigratedFocusPoints(activeStudent);
    if (points.length === 0) return 0;

    const lastViewed = localStorage.getItem(`sanad_notes_viewed_${activeStudent.id}`);
    if (!lastViewed) return points.length;

    const lastViewedTime = new Date(lastViewed).getTime();
    return points.filter((p) => new Date(p.updatedAt).getTime() > lastViewedTime).length;
  }, [activeStudent, canEditCurrentFamily, notesViewedTrigger]);

  useEffect(() => {
    if (activeTab === 'notes' && activeStudent && !canEditCurrentFamily) {
      localStorage.setItem(`sanad_notes_viewed_${activeStudent.id}`, new Date().toISOString());
      setNotesViewedTrigger((prev) => prev + 1);
    }
  }, [activeTab, activeStudent?.id, canEditCurrentFamily]);

  const [isScrolling, setIsScrolling] = useState<boolean>(false);
  const isScrollingRef = useRef<boolean>(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // Displays a continuous list across months, deduplicated and sorted chronologically
  const displayedEntries = useMemo(() => {
    if (!activeStudent?.entries || activeStudent.entries.length === 0) return [];

    // Deduplicate strictly by date: Ensure only ONE entry ever appears for the same calendar date
    const uniqueEntriesByDate = new Map<string, Entry>();
    activeStudent.entries.forEach((e) => {
      if (!uniqueEntriesByDate.has(e.date)) {
        uniqueEntriesByDate.set(e.date, e);
      } else {
        const existing = uniqueEntriesByDate.get(e.date)!;
        const isCurrentBetter =
          (e.hifzGrade !== null && existing.hifzGrade === null) ||
          (e.murajaaGrade !== null && existing.murajaaGrade === null) ||
          (e.id.startsWith('entry-') && !existing.id.startsWith('entry-'));
        if (isCurrentBetter) {
          uniqueEntriesByDate.set(e.date, e);
        }
      }
    });

    return Array.from(uniqueEntriesByDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [activeStudent?.entries]);

  // Today entry and tracking if today's card is currently visible in viewport
  const todayStr = useMemo(() => formatLocalDate(new Date()), []);
  const todayEntry = useMemo(() => {
    if (!activeStudent?.entries) return null;
    return activeStudent.entries.find((e) => e.date === todayStr) || null;
  }, [activeStudent?.entries, todayStr]);

  const [isTodayVisible, setIsTodayVisible] = useState<boolean>(false);

  useEffect(() => {
    if (!todayEntry) {
      setIsTodayVisible(false);
      return;
    }
    const el = document.getElementById(`entry-row-${todayEntry.id}`);
    if (!el || !scrollContainerRef.current) {
      setIsTodayVisible(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsTodayVisible(Boolean(entry && entry.isIntersecting));
      },
      {
        root: scrollContainerRef.current,
        threshold: 0.15,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [todayEntry?.id, displayedEntries.length]);

  // Find the single most recent entry that still has ANY ungraded portion
  const mostRecentUngradedEntryId = useMemo(() => {
    if (!activeStudent?.entries) return null;
    const sortedAllDesc = [...activeStudent.entries].sort((a, b) => b.date.localeCompare(a.date));
    const found = sortedAllDesc.find((e) => e.hifzGrade === null || e.murajaaGrade === null);
    return found ? found.id : null;
  }, [activeStudent?.entries]);

  // Single most-recent entry currently in this month's view
  const singleMostRecentInViewId = useMemo(() => {
    if (displayedEntries.length > 0) {
      return displayedEntries[displayedEntries.length - 1].id;
    }
    return null;
  }, [displayedEntries]);

  // Ref to target the latest homework entry in view
  const latestHomeworkRef = useRef<HTMLDivElement | null>(null);

  // Flag to skip resetting scroll to top (e.g., when repeating/adding a homework entry at the bottom)
  const skipResetScrollToTopRef = useRef<boolean>(false);
  const shouldScrollToBottomAfterAddRef = useRef<boolean>(false);
  const pendingScrollToLatestStudentIdRef = useRef<string | null>(null);

  // By default, automatically reset to the current month when switching students
  useEffect(() => {
    if (!activeStudentId) return;
    const n = new Date();
    setVisibleYearMonth({ year: n.getFullYear(), month: n.getMonth() + 1 });
  }, [activeStudentId]);

  // 1.4 SCROLL BEHAVIOR: Reading, Progress, Videos, and Notes open at the top.
  // Homework tab specifically opens directly at the VERY BOTTOM like WhatsApp (instant, zero visual jump/flicker).
  // Using useLayoutEffect sets scrollTop BEFORE the browser paints, completely eliminating any visible movement.
  const isInitialPositioningRef = useRef<boolean>(false);
  const lastScrolledStudentRef = useRef<string | null>(null);
  const prevActiveTabRef = useRef<StudentTopNavTab>(activeTab);

  useLayoutEffect(() => {
    if (activeTab === 'reading') {
      if (readingScrollRef.current) readingScrollRef.current.scrollTop = 0;
    } else if (activeTab === 'progress') {
      if (summaryScrollRef.current) summaryScrollRef.current.scrollTop = 0;
    } else if (activeTab === 'notes') {
      if (focusScrollRef.current) focusScrollRef.current.scrollTop = 0;
    } else if (activeTab === 'homework') {
      if (scrollContainerRef.current) {
        isInitialPositioningRef.current = true;
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        requestAnimationFrame(() => {
          isInitialPositioningRef.current = false;
        });
      }
    }
  }, [activeTab, activeStudentId]);

  // When displayedEntries populate or change for active student in homework tab, maintain bottom position before paint
  useLayoutEffect(() => {
    if (activeTab === 'homework' && displayedEntries.length > 0) {
      if (lastScrolledStudentRef.current !== activeStudentId || prevActiveTabRef.current !== 'homework') {
        lastScrolledStudentRef.current = activeStudentId;
        if (scrollContainerRef.current) {
          isInitialPositioningRef.current = true;
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
          requestAnimationFrame(() => {
            isInitialPositioningRef.current = false;
          });
        }
      }
    }
    prevActiveTabRef.current = activeTab;
  }, [activeTab, activeStudentId, displayedEntries.length]);

  // Helper to scroll only the list container to the target element without scrolling the browser window
  const scrollListToTarget = (target: HTMLElement | null, behavior: ScrollBehavior = 'smooth') => {
    const container = scrollContainerRef.current;
    if (!container || !target) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const targetTop = Math.max(0, targetRect.top - containerRect.top + container.scrollTop - 8);
    container.scrollTo({ top: targetTop, behavior });
  };

  // WhatsApp-style: Always open and scroll directly to the latest homework entry (centered in viewport)
  const scrollToLatestHomework = (smooth = false) => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    let targetEl: HTMLElement | null = null;
    if (activeStudent?.entries && activeStudent.entries.length > 0) {
      const sorted = [...activeStudent.entries].sort((a, b) => b.date.localeCompare(a.date));
      const latest = sorted[0];
      if (latest) {
        targetEl = document.getElementById(`entry-row-${latest.id}`);
      }
    }
    if (!targetEl && latestHomeworkRef.current) {
      targetEl = latestHomeworkRef.current;
    }

    if (targetEl) {
      scrollListToTarget(targetEl, smooth ? 'smooth' : 'auto');
    } else {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    }
  };

  // Ensure the view stays scrolled to the true bottom when a new entry is added
  useEffect(() => {
    if (shouldScrollToBottomAfterAddRef.current) {
      shouldScrollToBottomAfterAddRef.current = false;
      const scrollDown = (smooth = true) => {
        if (scrollContainerRef.current) {
          const container = scrollContainerRef.current;
          container.scrollTo({
            top: container.scrollHeight,
            behavior: smooth ? 'smooth' : 'auto',
          });
        }
      };
      requestAnimationFrame(() => {
        scrollDown(true);
        setTimeout(() => scrollDown(true), 60);
        setTimeout(() => scrollDown(false), 220);
      });
    }
  }, [displayedEntries.length]);

  // Handler to smoothly scroll directly to today's / latest homework entry for any student
  const scrollToStudentLatestHomework = (targetStudent?: Student) => {
    const student = targetStudent || activeStudent;
    if (!student || !student.entries || student.entries.length === 0) return;

    const sorted = [...student.entries].sort((a, b) => b.date.localeCompare(a.date));
    const latest = sorted[0];
    if (latest) {
      const el = document.getElementById(`entry-row-${latest.id}`);
      if (el) {
        scrollListToTarget(el, 'smooth');
      }
    }
  };

  // View today's homework: smoothly scrolls to today's entry (or closest) and highlights it
  const handleViewTodayHomework = () => {
    if (!activeStudent || !activeStudent.entries || activeStudent.entries.length === 0) return;
    const today = new Date();
    const todayDateStr = formatLocalDate(today);

    let target = activeStudent.entries.find((e) => e.date === todayDateStr);
    if (!target) {
      const sorted = [...activeStudent.entries].sort((a, b) => b.date.localeCompare(a.date));
      target = sorted[0];
    }

    if (target) {
      const el = document.getElementById(`entry-row-${target.id}`);
      if (el) {
        scrollListToTarget(el, 'smooth');
        setHighlightedEntryId(target.id);
        setTimeout(() => {
          setHighlightedEntryId((prev) => (prev === target.id ? null : prev));
        }, 1800);
      }
    }
  };

  // Selecting a month in the bottom sheet scrolls the list to that month
  const handleSelectMonthFromPicker = (year: number, month: number) => {
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    setVisibleYearMonth({ year, month });
    setIsMonthPickerOpen(false);

    setTimeout(() => {
      const headerEl = document.getElementById(`month-header-${monthKey}`);
      if (headerEl) {
        scrollListToTarget(headerEl, 'smooth');
      } else {
        const firstEntry = displayedEntries.find((e) => e.date.startsWith(monthKey));
        if (firstEntry) {
          const entryEl = document.getElementById(`entry-row-${firstEntry.id}`);
          scrollListToTarget(entryEl, 'smooth');
        }
      }
    }, 60);
  };

  // Handler for single-tapping student tab in bottom switcher: switches student
  const handleSelectStudent = (studentId: string) => {
    setActiveStudentId(studentId);
    if (activeTab === 'homework' && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  };

  // Handler for double-tapping any student tab in the bottom switcher: jumps to Homework
  const handleDoubleTapStudent = (studentId: string) => {
    setActiveStudentId(studentId);
    setActiveTab('homework');
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    });
  };

  // Scroll listener: throttled via requestAnimationFrame to guarantee smooth, lag-free scrolling
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    if (isInitialPositioningRef.current) return;

    // Only update isScrolling state once at scroll start to avoid re-rendering entire app on every frame
    if (!isScrollingRef.current) {
      isScrollingRef.current = true;
      setIsScrolling(true);
    }
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      isScrollingRef.current = false;
      setIsScrolling(false);
    }, 600);

    // Throttle DOM measuring with requestAnimationFrame to prevent layout thrashing and stutter
    if (scrollRafRef.current) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = scrollContainerRef.current;
      if (!container) return;

      const headers = container.querySelectorAll<HTMLElement>('[data-month-key]');
      if (headers.length === 0) return;

      const containerRect = container.getBoundingClientRect();
      let activeKey = '';
      for (let i = 0; i < headers.length; i++) {
        const h = headers[i];
        const rect = h.getBoundingClientRect();
        if (rect.top <= containerRect.top + 160) {
          activeKey = h.getAttribute('data-month-key') || '';
        }
      }

      if (!activeKey && headers.length > 0) {
        activeKey = headers[0].getAttribute('data-month-key') || '';
      }

      if (activeKey) {
        const [y, m] = activeKey.split('-');
        const yearNum = Number(y);
        const monthNum = Number(m);
        setVisibleYearMonth((prev) => {
          if (prev.year !== yearNum || prev.month !== monthNum) {
            return { year: yearNum, month: monthNum };
          }
          return prev;
        });
      }
    });
  };

  // Entry mutation handlers
  const handleUpdateEntry = (updated: Entry) => {
    if (!activeStudent) return;
    const standardUpdated: Entry = {
      ...updated,
      id: generateHomeworkEntryId(activeStudent.id, updated.date),
    };

    const existingEntry = activeStudent.entries.find(
      (e) => e.id === updated.id || e.date === updated.date
    );
    if (existingEntry) {
      let label: string | null = null;
      if (existingEntry.hifzGrade !== standardUpdated.hifzGrade) {
        label = `grade ${existingEntry.hifzGrade ?? '—'} → ${standardUpdated.hifzGrade ?? '—'}`;
      } else if (existingEntry.murajaaGrade !== standardUpdated.murajaaGrade) {
        label = `grade ${existingEntry.murajaaGrade ?? '—'} → ${standardUpdated.murajaaGrade ?? '—'}`;
      } else if (existingEntry.thirdGrade !== standardUpdated.thirdGrade) {
        label = `reading ${existingEntry.thirdGrade === 100 ? 'Done' : '—'} → ${standardUpdated.thirdGrade === 100 ? 'Done' : '—'}`;
      } else if (existingEntry.onTimeScore !== standardUpdated.onTimeScore) {
        label = `on time ${existingEntry.onTimeScore ?? '—'} → ${standardUpdated.onTimeScore ?? '—'}`;
      } else if (existingEntry.hifzText !== standardUpdated.hifzText) {
        label = 'hifz edited';
      } else if (existingEntry.murajaaText !== standardUpdated.murajaaText) {
        label = 'review edited';
      } else if (existingEntry.thirdText !== standardUpdated.thirdText) {
        label = 'reading edited';
      } else if (existingEntry.homeworkCount !== standardUpdated.homeworkCount) {
        label = `rows ${existingEntry.homeworkCount ?? 2} → ${standardUpdated.homeworkCount ?? 2}`;
      }
      if (label) {
        setLastUndo({
          label,
          studentId: activeStudent.id,
          prevEntry: existingEntry,
          currentEntryId: standardUpdated.id,
        });
      }
    }

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        const exists = s.entries.some((e) => e.id === updated.id || e.date === updated.date);
        const newEntries = exists
          ? s.entries.map((e) => (e.id === updated.id || e.date === updated.date ? standardUpdated : e))
          : [...s.entries, standardUpdated];
        return {
          ...s,
          entries: newEntries,
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      upsertEntryInSupabase(activeStudent.id, standardUpdated).catch((err) =>
        console.error('Failed to sync updated entry to Supabase:', err)
      );
    }
  };

  // Safely move an entry to a new date (no overwrite if date already exists; preserves all 3 homeworks & grades)
  const handleMoveEntryDate = (entry: Entry, newDate: string): boolean => {
    if (!activeStudent || !newDate) return false;
    if (newDate === entry.date) return true;

    const hasConflict = activeStudent.entries.some(
      (e) => e.date === newDate && e.id !== entry.id
    );
    if (hasConflict) {
      return false;
    }

    const newId = generateHomeworkEntryId(activeStudent.id, newDate);
    const movedEntry: Entry = {
      ...entry,
      id: newId,
      date: newDate,
    };

    setLastUndo({
      label: `date ${entry.date} → ${newDate}`,
      studentId: activeStudent.id,
      prevEntry: entry,
      currentEntryId: newId,
    });

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          entries: s.entries.map((e) => (e.id === entry.id ? movedEntry : e)),
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      upsertEntryInSupabase(activeStudent.id, movedEntry)
        .then((ok) => {
          if (ok && entry.id !== newId) {
            deleteEntryInSupabase(entry.id).catch((err) =>
              console.error('Failed to remove old entry after date move:', err)
            );
          }
        })
        .catch((err) =>
          console.error('Failed to sync moved entry to Supabase:', err)
        );
    }

    const [y, m] = newDate.split('-').map(Number);
    if (y && m && (visibleYearMonth.year !== y || visibleYearMonth.month !== m)) {
      setVisibleYearMonth({ year: y, month: m });
    }
    return true;
  };

  const handleDeleteEntry = (entryId: string, entryDate?: string) => {
    if (!activeStudent) return;
    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          entries: s.entries.filter((e) => {
            if (e.id === entryId) return false;
            if (entryDate && e.date === entryDate) return false;
            return true;
          }),
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      deleteEntryInSupabase(entryId).catch((err) =>
        console.error('Failed to delete entry from Supabase:', err)
      );
    }
  };

  const handleDuplicateEntry = (entry: Entry) => {
    if (!activeStudent) return;
    const attendanceSchedule =
      activeStudent.attendanceDays && activeStudent.attendanceDays.length > 0
        ? activeStudent.attendanceDays
        : activeFamily?.attendanceDays || [1, 5];
    const nextDate = getNextAttendanceDate(entry.date, attendanceSchedule);

    const newEntry: Entry = {
      id: generateHomeworkEntryId(activeStudent.id, nextDate),
      date: nextDate,
      hifzText: entry.hifzText,
      hifzGrade: null, // Ungraded
      murajaaText: entry.murajaaText,
      murajaaGrade: null, // Ungraded
    };

    skipResetScrollToTopRef.current = true;
    shouldScrollToBottomAfterAddRef.current = true;

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          entries: [newEntry, ...s.entries],
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      upsertEntryInSupabase(activeStudent.id, newEntry).catch((err) =>
        console.error('Failed to save duplicated entry to Supabase:', err)
      );
    }

    const [y, m] = nextDate.split('-').map(Number);
    setVisibleYearMonth({ year: y, month: m });
  };

  // Find the most recent entry of the current active student (for repeating last homework)
  const mostRecentStudentEntry = useMemo(() => {
    if (!activeStudent?.entries || activeStudent.entries.length === 0) return null;
    return [...activeStudent.entries].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [activeStudent]);

  // Handle repeating the last homework directly using the student's individual scheduled attendance days
  const handleRepeatLastHomework = (last: Entry | null) => {
    if (!activeStudent) return;
    const todayStr = formatLocalDate(new Date());
    const attendanceSchedule =
      activeStudent.attendanceDays && activeStudent.attendanceDays.length > 0
        ? activeStudent.attendanceDays
        : activeFamily?.attendanceDays || [1, 5];
    const targetDate = last
      ? getNextAttendanceDate(last.date, attendanceSchedule)
      : getNextAttendanceDate(todayStr, attendanceSchedule);

    const newEntry: Entry = {
      id: generateHomeworkEntryId(activeStudent.id, targetDate),
      date: targetDate,
      hifzText: last ? last.hifzText : '',
      hifzGrade: null,
      murajaaText: last ? last.murajaaText : '',
      murajaaGrade: null,
    };

    // Flag to prevent jumping to top and ensure bottom stays in view
    skipResetScrollToTopRef.current = true;
    shouldScrollToBottomAfterAddRef.current = true;

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          entries: [newEntry, ...s.entries],
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      upsertEntryInSupabase(activeStudent.id, newEntry).catch((err) =>
        console.error('Failed to save repeated entry to Supabase:', err)
      );
    }

    const [y, m] = targetDate.split('-').map(Number);
    if (y && m && (visibleYearMonth.year !== y || visibleYearMonth.month !== m)) {
      setVisibleYearMonth({ year: y, month: m });
    }

    const scrollToTrueBottom = (smooth = true) => {
      if (scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        container.scrollTo({
          top: container.scrollHeight,
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    };

    // Keep both newly added entry and "+" button fully visible at the true bottom
    requestAnimationFrame(() => {
      scrollToTrueBottom(true);
      setTimeout(() => scrollToTrueBottom(true), 60);
      setTimeout(() => scrollToTrueBottom(false), 220);
    });
  };

  // Handle copying the last N days (1 to 14) for a specific student onto their next scheduled attendance days
  const handleCopyLastNDays = (
    studentId: string,
    n: number
  ): { copiedCount: number; requestedCount: number; availableCount: number } => {
    const targetStudent = data.students.find((s) => s.id === studentId);
    if (!targetStudent || !targetStudent.entries || targetStudent.entries.length === 0) {
      return { copiedCount: 0, requestedCount: n, availableCount: 0 };
    }

    const targetFamily = data.families.find((f) => f.studentIds.includes(studentId));
    const sorted = [...targetStudent.entries].sort((a, b) => b.date.localeCompare(a.date));
    const availableCount = sorted.length;
    const countToCopy = Math.max(0, Math.min(n, availableCount));
    const lastN = sorted.slice(0, countToCopy);
    if (lastN.length === 0) {
      return { copiedCount: 0, requestedCount: n, availableCount: 0 };
    }

    // Capture and preserve scroll position unchanged
    const currentScrollTop = scrollContainerRef.current?.scrollTop;
    skipResetScrollToTopRef.current = true;

    const attendanceSchedule =
      targetStudent.attendanceDays && targetStudent.attendanceDays.length > 0
        ? targetStudent.attendanceDays
        : targetFamily?.attendanceDays || [1, 5];

    const shouldTrackOnTime =
      targetStudent.trackOnTime !== undefined
        ? targetStudent.trackOnTime
        : targetStudent.showOnTime !== undefined
        ? targetStudent.showOnTime
        : true;

    // Order chronologically so they are placed in the same order
    const chronological = [...lastN].reverse();
    let currDate = sorted[0]?.date || formatLocalDate(new Date());

    const newEntries: Entry[] = [];
    for (const item of chronological) {
      const nextDate = getNextAttendanceDate(currDate, attendanceSchedule);
      currDate = nextDate;

      const hasThird = Boolean(item.thirdText && item.thirdText.trim().length > 0);
      const resolvedHomeworkCount = item.homeworkCount || (hasThird ? 3 : 2);

      const newEntry: Entry = {
        id: generateHomeworkEntryId(targetStudent.id, nextDate),
        date: nextDate,
        hifzText: item.hifzText || '',
        hifzGrade: item.hifzGrade ?? null,
        murajaaText: item.murajaaText || '',
        murajaaGrade: item.murajaaGrade ?? null,
        thirdText: hasThird ? item.thirdText : undefined,
        thirdGrade: hasThird ? (item.thirdGrade ?? null) : undefined,
        fourthText: item.fourthText || undefined,
        fourthGrade: item.fourthGrade ?? undefined,
        homeworkCount: resolvedHomeworkCount,
        onTimeScore: shouldTrackOnTime ? (item.onTimeScore ?? null) : null,
        focusScore: item.focusScore ?? null,
      };
      newEntries.push(newEntry);
    }

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== targetStudent.id) return s;
        return {
          ...s,
          entries: [...newEntries, ...s.entries],
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      for (const entry of newEntries) {
        upsertEntryInSupabase(targetStudent.id, entry).catch((err) =>
          console.error('Failed to save copied entry to Supabase:', err)
        );
      }
    }

    // Restore scroll position after React state update
    requestAnimationFrame(() => {
      if (scrollContainerRef.current && currentScrollTop !== undefined) {
        scrollContainerRef.current.scrollTop = currentScrollTop;
      }
      requestAnimationFrame(() => {
        if (scrollContainerRef.current && currentScrollTop !== undefined) {
          scrollContainerRef.current.scrollTop = currentScrollTop;
        }
      });
    });

    return {
      copiedCount: newEntries.length,
      requestedCount: n,
      availableCount,
    };
  };

  // Surah Memorization Status Update Handler
  const handleUpdateSurahStatus = (surahNumber: number, status: SurahMemorizationStatus) => {
    if (!activeStudent) return;
    const updatedRatings = {
      ...(activeStudent.surahRatings || {}),
      [surahNumber]: status,
    };

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          surahRatings: updatedRatings,
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      updateStudentSurahRatingsInSupabase(activeStudent.id, updatedRatings, surahNumber, status).catch((err) =>
        console.error('Failed to update surah status in Supabase:', err)
      );
    }
  };

  // Direct Surah Memorization update for any selected student modal
  const handleModalUpdateSurahStatus = (studentId: string, surahNumber: number, status: SurahMemorizationStatus) => {
    const targetStudent = data.students.find((s) => s.id === studentId);
    const updatedRatings = {
      ...(targetStudent?.surahRatings || {}),
      [surahNumber]: status,
    };

    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          surahRatings: updatedRatings,
        };
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      updateStudentSurahRatingsInSupabase(studentId, updatedRatings, surahNumber, status).catch((err) =>
        console.error('Failed to update modal surah status in Supabase:', err)
      );
    }
  };

  // Student Tilawa Surah & Ayah update handler
  const handleUpdateStudentTilawa = (studentId: string, surahNumber: number, ayahNumber: number) => {
    setData((prev) => {
      const updatedStudents = prev.students.map((s) =>
        s.id === studentId ? { ...s, tilawaSurah: surahNumber, tilawaAyah: ayahNumber } : s
      );
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      updateStudentTilawaInSupabase(studentId, surahNumber, ayahNumber).catch((err) =>
        console.error('Failed to update student tilawa in Supabase:', err)
      );
    }
  };

  // Individual Student Attendance Schedule Save Handler
  const handleSaveStudentAttendance = (studentId: string, days: number[]) => {
    setData((prev) => {
      const updatedStudents = prev.students.map((s) =>
        s.id === studentId ? { ...s, attendanceDays: days } : s
      );
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      updateStudentAttendanceInSupabase(studentId, days).catch((err) =>
        console.error('Failed to update student attendance in Supabase:', err)
      );
    }
  };

  const handleSaveAllStudentsAttendance = (updates: Record<string, number[]>) => {
    setData((prev) => {
      const updatedStudents = prev.students.map((s) => {
        if (updates[s.id]) {
          return { ...s, attendanceDays: updates[s.id] };
        }
        return s;
      });
      return { ...prev, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      Object.entries(updates).forEach(([stId, days]) => {
        updateStudentAttendanceInSupabase(stId, days).catch((err) =>
          console.error(`Failed to update attendance for ${stId} in Supabase:`, err)
        );
      });
    }
  };

  // Legacy/Family Attendance Schedule Save Handler (keeps students in sync if called)
  const handleSaveFamilyAttendance = (familyId: string, days: number[]) => {
    setData((prev) => {
      const updatedFamilies = prev.families.map((f) =>
        f.id === familyId ? { ...f, attendanceDays: days } : f
      );
      const targetFam = prev.families.find((f) => f.id === familyId);
      const updatedStudents = prev.students.map((s) => {
        if (targetFam?.studentIds.includes(s.id)) {
          return { ...s, attendanceDays: days };
        }
        return s;
      });
      return { ...prev, families: updatedFamilies, students: updatedStudents };
    });

    if (isSupabaseConfigured()) {
      updateFamilyAttendanceInSupabase(familyId, days).catch((err) =>
        console.error('Failed to update family attendance in Supabase:', err)
      );
      const targetFam = data.families.find((f) => f.id === familyId);
      targetFam?.studentIds.forEach((stId) => {
        updateStudentAttendanceInSupabase(stId, days).catch((err) =>
          console.error(`Failed to update attendance for student ${stId} in Supabase:`, err)
        );
      });
    }
  };

  // Student Profile Photo & Framing Position Handler
  const handleUpdateStudentPhoto = (
    studentId: string,
    photoUrl: string,
    photoPosition: string = '50% 20%',
    photoZoom: number = 1.0
  ) => {
    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId
          ? {
              ...st,
              photoUrl: photoUrl.trim() || undefined,
              photoPosition,
              photoZoom,
            }
          : st
      ),
    }));

    if (isSupabaseConfigured()) {
      updateStudentPhotoInSupabase(studentId, photoUrl, photoPosition, photoZoom).catch((err) =>
        console.warn('Supabase photo update error:', err)
      );
    }
  };

  // Student Focus Points Handler (Autosave shared list)
  const handleSaveFocusPoints = (studentId: string, focusPoints: FocusPoint[]) => {
    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId
          ? {
              ...st,
              focusPoints,
            }
          : st
      ),
    }));
  };

  // Student Preferences Handler (Track On-Time toggle, Focus Rate toggle/score, Visible top tabs, Learn sections)
  const handleUpdateStudentPreferences = async (
    studentId: string,
    preferences: {
      trackOnTime?: boolean;
      showOnTime?: boolean;
      showFocusScore?: boolean;
      focusScore?: number;
      visibleTabs?: StudentTopNavTab[];
      visibleLearnSections?: LearnSection[];
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (preferences.trackOnTime !== undefined) {
      if (!isSupabaseConfigured()) {
        return { ok: false, error: 'Database is not connected.' };
      }

      const result = await updateStudentTrackOnTimeInSupabase(studentId, preferences.trackOnTime);
      if (!result.ok) {
        return result;
      }
    }

    if (preferences.visibleTabs !== undefined || preferences.visibleLearnSections !== undefined) {
      if (!isSupabaseConfigured()) {
        return { ok: false, error: 'Database is not connected.' };
      }

      const currentStudent = data.students.find((st) => st.id === studentId);
      const nextVisibleTabs: StudentTopNavTab[] =
        preferences.visibleTabs && preferences.visibleTabs.length > 0
          ? preferences.visibleTabs
          : currentStudent?.visibleTabs && currentStudent.visibleTabs.length > 0
          ? currentStudent.visibleTabs
          : ['homework', 'reading', 'progress', 'videos', 'notes'];
      const nextLearnSections: LearnSection[] =
        preferences.visibleLearnSections && preferences.visibleLearnSections.length > 0
          ? preferences.visibleLearnSections
          : currentStudent?.visibleLearnSections && currentStudent.visibleLearnSections.length > 0
          ? currentStudent.visibleLearnSections
          : ['videos', 'tajweed'];

      const result = await updateStudentVisibleTabsInSupabase(
        studentId,
        nextVisibleTabs,
        nextLearnSections
      );
      if (!result.ok) {
        return result;
      }
    }

    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId
          ? {
              ...st,
              ...preferences,
            }
          : st
      ),
    }));

    return { ok: true };
  };

  // Student Memorization Focus Notes & Recitation Bookmark Handler
  const handleSaveFocusNotes = (
    studentId: string,
    memorizationFocus: string,
    tilawaSurah: number,
    tilawaAyah: number,
    motivationalMessage?: string
  ) => {
    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId
          ? {
              ...st,
              memorizationFocus: memorizationFocus.trim() || undefined,
              tilawaSurah,
              tilawaAyah,
              motivationalMessage:
                motivationalMessage !== undefined
                  ? motivationalMessage.trim() || undefined
                  : st.motivationalMessage,
            }
          : st
      ),
    }));

    if (isSupabaseConfigured()) {
      updateStudentFocusInSupabase(
        studentId,
        memorizationFocus,
        tilawaSurah,
        tilawaAyah,
        motivationalMessage
      ).catch((err) => console.warn('Supabase focus update error:', err));
    }
  };

  // Handler for Weekly Star Settings: motivational note, title, manual star override & toggle (Req 9)
  const handleSaveWeeklyStarSettings = (
    studentId: string,
    weekEndDate: string,
    settings: {
      message: string;
      title: string;
      manualStars?: number;
      disableAuto: boolean;
    }
  ) => {
    setData((prev) => ({
      ...prev,
      students: prev.students.map((st) => {
        if (st.id !== studentId) return st;

        const currentManualList = st.manualWeeklyStars || [];
        let updatedManualList: ManualWeeklyStars[];

        const existingIdx = currentManualList.findIndex(
          (m) => m.weekEndDate === weekEndDate || m.weekEndDate === addDays(weekEndDate, 1)
        );
        const existingEntry = existingIdx >= 0 ? currentManualList[existingIdx] : null;

        if (settings.disableAuto || settings.title || settings.message) {
          const newEntry: ManualWeeklyStars = {
            weekEndDate,
            stars: typeof settings.manualStars === 'number' ? settings.manualStars : (existingEntry?.stars ?? 0),
            disabledAuto: settings.disableAuto,
            title: settings.title ? settings.title.trim() : undefined,
            message: settings.message ? settings.message.trim() : undefined,
          };
          if (existingIdx >= 0) {
            updatedManualList = [...currentManualList];
            updatedManualList[existingIdx] = newEntry;
          } else {
            updatedManualList = [...currentManualList, newEntry];
          }
        } else {
          updatedManualList = currentManualList.filter(
            (m) => m.weekEndDate !== weekEndDate && m.weekEndDate !== addDays(weekEndDate, 1)
          );
        }

        return {
          ...st,
          motivationalMessage: settings.message ? settings.message.trim() : undefined,
          manualWeeklyStars: updatedManualList,
        };
      }),
    }));

    if (isSupabaseConfigured()) {
      const student = data.students.find((s) => s.id === studentId);
      if (student) {
        const studentManualList = student.manualWeeklyStars || [];
        const existingIdx = studentManualList.findIndex(
          (m) => m.weekEndDate === weekEndDate || m.weekEndDate === addDays(weekEndDate, 1)
        );
        let listToSave: ManualWeeklyStars[];
        if (settings.disableAuto || settings.title || settings.message) {
          const entry: ManualWeeklyStars = {
            weekEndDate,
            stars: typeof settings.manualStars === 'number' ? settings.manualStars : 5,
            disabledAuto: settings.disableAuto,
            title: settings.title ? settings.title.trim() : undefined,
            message: settings.message ? settings.message.trim() : undefined,
          };
          if (existingIdx >= 0) {
            listToSave = [...studentManualList];
            listToSave[existingIdx] = entry;
          } else {
            listToSave = [...studentManualList, entry];
          }
        } else {
          listToSave = studentManualList.filter(
            (m) => m.weekEndDate !== weekEndDate && m.weekEndDate !== addDays(weekEndDate, 1)
          );
        }

        saveWeeklyStarSettingsInSupabase(studentId, weekEndDate, settings, listToSave)
          .catch((err) => console.warn('Supabase weekly stars save notice:', err));

        updateStudentFocusInSupabase(
          studentId,
          student.memorizationFocus || '',
          student.tilawaSurah,
          student.tilawaAyah,
          settings.message
        ).catch((err) => console.warn('Supabase focus update error:', err));
      }
    }
  };

  // Smart Voice Dictation & AI Homework Handler
  const handleSaveVoiceHomework = (
    studentId: string,
    entryDate: string,
    hifz: string,
    revision: string,
    grade?: GradeValue,
    memorizationFocus?: string,
    tilawaSurah?: number,
    tilawaAyah?: number
  ) => {
    // 1. If hifz or revision is present, add new homework entry
    if (hifz || revision) {
      const newEntry: Entry = {
        id: generateHomeworkEntryId(studentId, entryDate),
        date: entryDate,
        hifzText: hifz || '—',
        hifzGrade: grade ?? null,
        murajaaText: revision || '',
        murajaaGrade: null,
      };

      setData((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === studentId
            ? {
                ...st,
                entries: [newEntry, ...st.entries],
              }
            : st
        ),
      }));

      if (isSupabaseConfigured()) {
        upsertEntryInSupabase(studentId, newEntry).catch((err) =>
          console.warn('Supabase entry upsert error:', err)
        );
      }
    }

    // 2. Update focus notes and tilawa bookmark
    if (memorizationFocus !== undefined || tilawaSurah !== undefined) {
      handleSaveFocusNotes(
        studentId,
        memorizationFocus !== undefined ? memorizationFocus : (activeStudent?.memorizationFocus || ''),
        tilawaSurah !== undefined ? tilawaSurah : (activeStudent?.tilawaSurah || 18),
        tilawaAyah !== undefined ? tilawaAyah : (activeStudent?.tilawaAyah || 1)
      );
    }
  };

  const handleResetData = () => {
    const initial = getInitialData();
    setData(initial);
    localStorage.removeItem(STORAGE_KEY);
    const n = new Date();
    setVisibleYearMonth({ year: n.getFullYear(), month: n.getMonth() + 1 });
  };

  // If in portal view, render the Master Portal
  if (currentView === 'portal') {
    return (
      <>
        <MainPortal
          families={data.families}
          students={data.students}
          onSelectFamilyAndStudent={handleSelectFamilyAndStudent}
          authState={authState}
          onLoginSuccess={handleLoginSuccess}
          onLogout={handleLogout}
          isTeacherMode={isTeacher && teacherModeActive}
          onToggleTeacherMode={handleToggleTeacherMode}
          onOpenStudentSettings={(st) => setSettingsStudentId(st.id)}
          onSyncToSupabase={() => syncAllLocalDataToSupabase(data)}
          onUpdateFamilyOrder={handleUpdateFamilyOrder}
          onUpdateFamilyParentPassword={handleUpdateFamilyParentPassword}
          onAddFamily={handleAddFamily}
          onAddStudent={handleAddStudent}
        />
        {settingsStudent && (
          <StudentSettingsModal
            isOpen={Boolean(settingsStudent)}
            onClose={() => setSettingsStudentId(null)}
            student={settingsStudent}
            familyName={data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.name}
            familyId={data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.id}
            isTeacherMode={canEdit(authState, data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.id)}
            onUpdateStudentAttendanceDays={(stId, days) => handleSaveStudentAttendance(stId, days)}
            onUpdateStudentPhoto={handleUpdateStudentPhoto}
            onUpdateStudentShareToken={handleSaveStudentShareToken}
            onUpdateStudentPreferences={handleUpdateStudentPreferences}
          />
        )}
      </>
    );
  }

  // Route / Component Guard for Parent Role: block access if attempting to view a different family
  if (
    authState.role === 'parent' &&
    authState.scopedFamilyId &&
    activeFamily &&
    activeFamily.id !== authState.scopedFamilyId
  ) {
    const myFam = data.families.find((f) => f.id === authState.scopedFamilyId);
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F5EFDD] text-[#1F2A3D]" dir="ltr">
        <div className="w-16 h-16 rounded-full bg-red-100 border border-red-300 flex items-center justify-center text-red-600 mb-4 shadow-sm">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold mb-2 font-sans text-red-800">
          غير مصرح بالوصول (Not Authorized)
        </h1>
        <p className="text-sm text-[#5B6478] max-w-sm mb-6 leading-relaxed font-sans">
          حساب ولي الأمر مقيد بعائلتك فقط ({myFam?.name || 'عائلتك'}). لا يمكنك عرض أو تعديل بيانات عائلة أخرى.
        </p>
        <button
          onClick={() => {
            if (myFam) {
              setActiveFamilyId(myFam.id);
              if (myFam.studentIds[0]) setActiveStudentId(myFam.studentIds[0]);
            }
          }}
          className="px-6 py-2.5 rounded-full bg-[#0E5C56] text-white font-bold text-sm shadow-md hover:bg-[#0B4D48] transition-all cursor-pointer active:scale-95"
        >
          العودة إلى عائلتي (Return to My Family)
        </button>
      </div>
    );
  }

  return (
    <div
      id="sanad-app-root"
      dir="ltr"
      className="w-full h-screen h-[100dvh] flex flex-col bg-[#F5EFDD] text-[#1F2A3D] font-sans overflow-hidden selection:bg-[#B8860B]/20"
      style={{
        backgroundImage: `radial-gradient(circle at 10% 20%, rgba(184, 134, 11, 0.04) 0%, transparent 40%), radial-gradient(circle at 90% 80%, rgba(14, 92, 86, 0.05) 0%, transparent 40%)`,
      }}
    >
      {/* Top Navigation Grid Bar: ONE dark green bar #1F5A4E replacing BOTH old header and old tab row */}
      <TopNavGridBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        visibleTabs={activeStudent?.visibleTabs}
        unreadNotesCount={unreadNotesCount}
      />

      {/* WhatsApp-style floating small date pill for current scrolling month (appears while scrolling, fades out when idle) */}
      <div
        id="whatsapp-scroll-month-pill"
        aria-hidden={!isScrolling}
        className={`pointer-events-none fixed top-[60px] sm:top-[64px] left-1/2 -translate-x-1/2 z-35 transition-all duration-300 ease-out ${
          isScrolling && activeTab === 'homework'
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-90 -translate-y-1 pointer-events-none'
        }`}
      >
        <div className="px-3.5 py-1 rounded-full bg-[#0E5C56]/90 backdrop-blur-md text-[#F5EFDD] text-[11px] sm:text-xs font-sans font-bold shadow-md border border-[#B8860B]/30 flex items-center justify-center select-none tracking-wide">
          <span>{visibleMonthLabel}</span>
        </div>
      </div>

      {/* Main Content Area with Tab-Isolated Scroll Containers (1.4) */}
      <main id="main-content-area" className="flex-1 min-h-0 w-full relative overflow-hidden flex flex-col">
        {/* If Reading Tab is selected, show the Reading Card with dedicated scroll container */}
        {activeTab === 'reading' && (
          <div
            ref={readingScrollRef}
            id="reading-scroll-view"
            className="flex-1 min-h-0 w-full overflow-y-auto relative pt-1 pb-4 sm:pb-6 px-2 sm:px-4"
          >
            <div className="w-full mx-auto flex flex-col items-stretch space-y-2 max-w-[490px] sm:w-[490px]">
              <StudentReadingCard
                student={activeStudent}
                onSelectTab={setActiveTab}
                isTeacherMode={canEditCurrentFamily}
                onUpdateStudentTilawa={handleUpdateStudentTilawa}
              />
            </div>
          </div>
        )}

        {/* If Progress Tab is selected (renamed from Memorization Summary), show the Full In-Page Summary View */}
        {activeTab === 'progress' && (
          <div
            ref={summaryScrollRef}
            id="summary-scroll-view"
            className="flex-1 min-h-0 w-full overflow-y-auto relative pt-1 pb-4 sm:pb-6 px-2 sm:px-4"
          >
            <div className="w-full mx-auto flex flex-col items-stretch space-y-2 max-w-7xl">
              <StudentMemorizationSummaryView
                student={activeStudent}
                isTeacherMode={canEditCurrentFamily}
                onUpdateSurahStatus={(surahNumber, status) => {
                  if (activeStudent) {
                    handleModalUpdateSurahStatus(activeStudent.id, surahNumber, status);
                  }
                }}
                onReturnToHomework={() => setActiveTab('homework')}
              />
            </div>
          </div>
        )}

        {/* If Learn Tab is selected (internal id: videos), show the Learn View (Videos + Tajweed) */}
        {activeTab === 'videos' && (
          <div
            id="videos-scroll-view"
            className="flex-1 min-h-0 w-full overflow-y-auto relative pt-1 pb-4 sm:pb-6 px-2 sm:px-4"
          >
            <div className="w-full mx-auto flex flex-col items-stretch space-y-2 max-w-[640px]">
              <LearnView
                student={activeStudent}
                isTeacherMode={canEditCurrentFamily}
                allStudents={data.students}
              />
            </div>
          </div>
        )}

        {/* If Notes Tab is selected (renamed from Focus Notes), show the Focus Notes View with dedicated scroll container */}
        {activeTab === 'notes' && (
          <div
            ref={focusScrollRef}
            id="focus-scroll-view"
            className="flex-1 min-h-0 w-full overflow-y-auto relative pt-1 pb-4 sm:pb-6 px-2 sm:px-4"
          >
            <div className="w-full mx-auto flex flex-col items-stretch space-y-2 max-w-[490px] sm:w-[490px]">
              <StudentFocusNotesView
                student={activeStudent}
                onSelectTab={setActiveTab}
                isTeacherMode={canEditCurrentFamily}
                onSaveFocusPoints={handleSaveFocusPoints}
              />
            </div>
          </div>
        )}

        {/* List of Homework Entries across months with sticky month headers (Visible when activeTab === 'homework') */}
        {activeTab === 'homework' && (
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            id="main-scroll-view"
            className="flex-1 min-h-0 w-full overflow-y-auto relative pt-1 pb-4 sm:pb-6 px-2 sm:px-4"
          >
            <div className="w-full mx-auto flex flex-col items-stretch space-y-2 max-w-[490px] sm:w-[490px]">
              <div id="homework-list" className="space-y-1.5 pt-0.5">
            {displayedEntries.length === 0 ? (
              <div
                id="empty-homework-state"
                className="rounded-2xl border border-dashed border-[#B8860B]/25 bg-white p-6 text-center shadow-2xs"
              >
                <BookOpen className="w-7 h-7 mx-auto text-[#B8860B]/60 mb-1.5" />
                <h3 className="font-sans font-bold text-xs sm:text-sm text-[#0E5C56]">
                  No homework entries recorded yet
                </h3>
              </div>
            ) : (
              (() => {
                const isYusuf = Boolean(
                  activeStudent && (
                    activeStudent.id === 'student-yusuf' ||
                    activeStudent.name.toLowerCase().includes('yusuf') ||
                    activeStudent.arabicName?.includes('يوسف')
                  )
                );

                return displayedEntries.map((entry, idx) => {
                  const entryMonthKey = entry.date.slice(0, 7);
                  const prevEntry = displayedEntries[idx - 1];
                  const isFirstEntryOfMonth = !prevEntry || !prevEntry.date.startsWith(entryMonthKey);

                  // Calculate week bounds for this entry
                  const weekBounds = getWeekBounds(parseLocalDate(entry.date));
                  const weekEndThursday = weekBounds.endStr;
                  const nextSaturdayStr = addDays(weekEndThursday, 2);

                  const nextEntry = displayedEntries[idx + 1];
                  const isLastEntryOfWeek =
                    !nextEntry ||
                    getWeekBounds(parseLocalDate(nextEntry.date)).endStr !== weekEndThursday;

                  const hasSubsequentSaturdayEntry = Boolean(
                    activeStudent?.entries?.some((e) => e.date >= nextSaturdayStr)
                  );

                  // Show star band at the end of a week ONLY after the next week has started
                  // (i.e. only if an entry exists on Saturday or later of the following week).
                  // If no card is placed on Saturday or after, this evaluation does not appear.
                  const shouldShowStarBand = isLastEntryOfWeek && hasSubsequentSaturdayEntry;

                  const weekRating =
                    shouldShowStarBand && activeStudent
                      ? getWeeklyStarRating(
                          weekEndThursday,
                          activeStudent.entries,
                          activeStudent.manualWeeklyStars,
                          new Date()
                        )
                      : null;

                  return (
                    <React.Fragment key={`entry-frag-${entry.id}`}>
                      {/* Section Month Divider in the feed between months - ALWAYS visible */}
                      {isFirstEntryOfMonth && (() => {
                        const [y, m] = entryMonthKey.split('-');
                        const d = new Date(Number(y), Number(m) - 1, 1);
                        const monthHeaderLabel = d
                          .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                          .toUpperCase();
                        return (
                          <div
                            id={`month-header-${entryMonthKey}`}
                            data-month-key={entryMonthKey}
                            className="w-full py-1.5 px-3 bg-[#F5EFDD]/95 border border-[#B8860B]/15 text-[#0E5C56] font-sans font-extrabold text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-between my-2 rounded-lg shadow-2xs select-none"
                          >
                            <span>{monthHeaderLabel}</span>
                          </div>
                        );
                      })()}

                      <div
                        key={`entry-group-${entry.id}`}
                        ref={entry.id === singleMostRecentInViewId ? latestHomeworkRef : undefined}
                        className="w-full"
                      >
                        <HomeworkRow
                          key={`entry-row-item-${entry.id}`}
                          entry={entry}
                          isTeacherMode={canEditCurrentFamily}
                          isMostRecentUngraded={entry.id === mostRecentUngradedEntryId}
                          isSingleMostRecentInView={entry.id === singleMostRecentInViewId}
                          isHighlighted={entry.id === highlightedEntryId}
                          selectedMonthPrefix={visibleMonthPrefix}
                          studentSurahRatings={activeStudent?.surahRatings}
                          showOnTime={
                            activeStudent?.trackOnTime !== undefined
                              ? activeStudent.trackOnTime
                              : activeStudent?.showOnTime !== undefined
                              ? activeStudent.showOnTime
                              : true
                          }
                          showFocusScore={activeStudent?.showFocusScore ?? false}
                          focusScore={activeStudent?.focusScore ?? 95}
                          onUpdateEntry={handleUpdateEntry}
                          onMoveEntryDate={handleMoveEntryDate}
                          onDeleteEntry={handleDeleteEntry}
                          onDuplicateEntry={handleDuplicateEntry}
                          onUpdateSurahStatus={handleUpdateSurahStatus}
                          onOpenSurahInMushaf={(surahNum) => {
                            if (activeStudent) {
                              handleUpdateStudentTilawa(activeStudent.id, surahNum, 1);
                              setActiveTab('reading');
                            }
                          }}
                        />

                        {/* Weekly Star Band */}
                        {shouldShowStarBand && weekRating !== null && (() => {
                          const now = new Date();
                          const isCurrent = isCurrentStudyWeek(weekEndThursday, now);

                          const manualWeekConfig = activeStudent.manualWeeklyStars?.find(
                            (m) =>
                              m.weekEndDate === weekEndThursday ||
                              m.weekEndDate === addDays(weekEndThursday, 1)
                          );

                          // Dynamically select a preset message from the matching star tier
                          const defaultDynamicTitle = getDefaultMotivationalTitle(
                            weekRating.stars,
                            `${activeStudent.id}-${weekEndThursday}`
                          );

                          // Preserves custom title if teacher edited or set one
                          const displayWeekTitle =
                            manualWeekConfig?.title && manualWeekConfig.title.trim().length > 0
                              ? manualWeekConfig.title
                              : defaultDynamicTitle;

                          const displayWeekSubtitle = manualWeekConfig?.message || activeStudent.motivationalMessage;

                          return (
                            <WeeklyStarBand
                              key={`week-stars-${weekEndThursday}`}
                              stars={weekRating.stars}
                              autoStars={weekRating.autoStars}
                              isManualOverride={weekRating.isManual}
                              idPrefix={`week-stars-${weekEndThursday}`}
                              title={displayWeekTitle}
                              subtitle={displayWeekSubtitle}
                              isTeacherMode={canEditCurrentFamily}
                              isPastWeek={!isCurrent}
                              onSaveWeeklySettings={(settings) => {
                                handleSaveWeeklyStarSettings(activeStudent.id, weekEndThursday, settings);
                              }}
                              onUpdateMotivationalMessage={(newMsg, newTitle) => {
                                handleSaveWeeklyStarSettings(activeStudent.id, weekEndThursday, {
                                  message: newMsg,
                                  title: newTitle || displayWeekTitle,
                                  manualStars: weekRating.stars,
                                  disableAuto: weekRating.isManual,
                                });
                              }}
                            />
                          );
                        })()}
                      </div>
                    </React.Fragment>
                  );
                });
              })()
            )}

            {/* Teacher / Parent Edit Mode: Centered "Repeat +" Button */}
            {canEditCurrentFamily && (
              <AddHomeworkRow
                lastEntry={mostRecentStudentEntry}
                onRepeatLastEntry={handleRepeatLastHomework}
                onOpenVoiceDictation={() => setIsVoiceModalOpen(true)}
              />
            )}

            {/* Bottom Breathing Room Spacer to guarantee clean spacing above bottom switcher */}
            <div id="homework-list-bottom-spacer" className="h-10 sm:h-14 w-full shrink-0" aria-hidden="true" />
          </div>
            </div>
          </div>
        )}
      </main>

      {/* Month Selection Bottom Sheet */}
      <MonthPickerBottomSheet
        isOpen={isMonthPickerOpen}
        onClose={() => setIsMonthPickerOpen(false)}
        currentYear={visibleYearMonth.year}
        currentMonth={visibleYearMonth.month}
        entries={activeStudent?.entries || []}
        onSelectMonth={handleSelectMonthFromPicker}
      />

      {/* Fixed Bottom Bar: ONE bar, #FBF8F0, with full-name student switcher & Voice AI + Menu buttons */}
      <AppBottomBar
        students={visibleStudents}
        activeStudentId={activeStudentId}
        onSelectStudent={handleSelectStudent}
        onDoubleTapStudent={handleDoubleTapStudent}
        isTeacherMode={isTeacher && teacherModeActive}
        onToggleTeacherMode={handleToggleTeacherMode}
        onOpenTeacherLogin={() => setIsTeacherPasswordModalOpen(true)}
        onOpenVoiceDictation={() => setIsVoiceModalOpen(true)}
        onOpenParentReport={() => setIsParentReportOpen(true)}
        isSupabaseConnected={isSupabaseConnected}
        authState={authState}
        onLogout={handleLogout}
        onOpenPortal={handleOpenPortal}
        onOpenAttendance={() => setIsFamilyAttendanceOpen(true)}
        onOpenStudentSettings={(st) => setSettingsStudentId(st.id)}
        onResetData={handleResetData}
        lastUndoLabel={lastUndo?.label ?? null}
        onUndoLastChange={() => {
          if (!lastUndo) return;
          const { studentId, prevEntry, currentEntryId } = lastUndo;
          setLastUndo(null);
          setData((prev) => ({
            ...prev,
            students: prev.students.map((s) => {
              if (s.id !== studentId) return s;
              const exists = s.entries.some((e) => e.id === currentEntryId || e.id === prevEntry.id);
              const newEntries = exists
                ? s.entries.map((e) =>
                    e.id === currentEntryId || e.id === prevEntry.id ? prevEntry : e
                  )
                : [...s.entries, prevEntry];
              return { ...s, entries: newEntries };
            }),
          }));
          if (isSupabaseConfigured()) {
            upsertEntryInSupabase(studentId, prevEntry)
              .then((ok) => {
                if (ok && currentEntryId !== prevEntry.id) {
                  deleteEntryInSupabase(currentEntryId).catch((err) =>
                    console.error('Failed to delete moved entry during undo:', err)
                  );
                }
              })
              .catch((err) => console.error('Failed to sync undo to Supabase:', err));
          }
        }}
      />

      {/* Teacher / Parent Password Modal */}
      <TeacherPasswordModal
        isOpen={isTeacherPasswordModalOpen}
        onClose={() => setIsTeacherPasswordModalOpen(false)}
        families={data.families}
        onLoginSuccess={(auth) => {
          handleLoginSuccess(auth);
          if (auth.role === 'teacher') {
            setTeacherModeActive(true);
          }
        }}
      />

      {/* Smart Voice Dictation & AI Homework Modal */}
      {activeStudent && (
        <VoiceHomeworkModal
          isOpen={isVoiceModalOpen}
          onClose={() => setIsVoiceModalOpen(false)}
          student={activeStudent}
          onSaveNewHomework={handleSaveVoiceHomework}
        />
      )}

      {/* Parent Report Modal */}
      <ParentReportModal
        isOpen={isParentReportOpen}
        onClose={() => setIsParentReportOpen(false)}
        students={data.students}
        initialStudent={activeStudent}
        canEditStudent={(studentId) => {
          const famId = data.families.find((f) => f.studentIds.includes(studentId))?.id;
          return canEdit(authState, famId);
        }}
        onCopyLastNDays={handleCopyLastNDays}
      />

      {/* Dedicated Separate Page / Modal for Student Settings (Attendance Days & Direct Share Link) */}
      {settingsStudent && (
        <StudentSettingsModal
          isOpen={Boolean(settingsStudent)}
          onClose={() => setSettingsStudentId(null)}
          student={settingsStudent}
          familyName={data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.name || activeFamily?.name}
          familyId={data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.id || activeFamily?.id}
          isTeacherMode={canEdit(authState, data.families.find((f) => f.studentIds.includes(settingsStudent.id))?.id || activeFamily?.id)}
          onUpdateStudentAttendanceDays={(stId, days) => handleSaveStudentAttendance(stId, days)}
          onUpdateStudentPhoto={handleUpdateStudentPhoto}
          onUpdateStudentShareToken={handleSaveStudentShareToken}
          onUpdateStudentPreferences={handleUpdateStudentPreferences}
        />
      )}

      {/* Student Attendance Settings Modal (Teacher / Parent Mode) */}
      {activeFamily && (
        <StudentAttendanceModal
          isOpen={isFamilyAttendanceOpen}
          onClose={() => {
            setIsFamilyAttendanceOpen(false);
            setAttendanceModalStudentId(null);
          }}
          family={activeFamily}
          students={data.students}
          initialStudentId={attendanceModalStudentId || activeStudentId}
          onSaveStudentDays={handleSaveStudentAttendance}
          onSaveAllStudentsDays={handleSaveAllStudentsAttendance}
        />
      )}

      {/* Student Surah Memorization Tracker Modal */}
      {selectedSurahStudent && (
        <SurahProgressModal
          isOpen={Boolean(selectedSurahStudent)}
          onClose={() => setSelectedSurahStudent(null)}
          student={data.students.find((s) => s.id === selectedSurahStudent.id) || selectedSurahStudent}
          isTeacherMode={canEdit(
            authState,
            data.families.find((f) => f.studentIds.includes(selectedSurahStudent.id))?.id || activeFamily?.id
          )}
          onUpdateSurahStatus={(surahNumber, status) => {
            handleModalUpdateSurahStatus(selectedSurahStudent.id, surahNumber, status);
            // Also keep local state updated
            setSelectedSurahStudent((prev) =>
              prev
                ? {
                    ...prev,
                    surahRatings: {
                      ...(prev.surahRatings || {}),
                      [surahNumber]: status,
                    },
                  }
                : null
            );
          }}
        />
      )}
    </div>
  );
}
