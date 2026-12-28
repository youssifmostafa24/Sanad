import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  X,
  Edit3,
  ChevronDown,
  ArrowRight,
} from 'lucide-react';
import {
  QURAN_SURAHS,
  QuranSurah,
  formatQuranHomework,
  parseQuranHomework,
  getSurahFromHomework,
  SURAH_STATUS_OPTIONS,
  getSurahStatusMeta,
  normalizeArabicName,
} from '../data/quranSurahs';
import { SurahMemorizationStatus, GradeValue } from '../types';
import { getGradeBadgeStyle } from './GradeBadge';

interface InlineHomeworkEditorProps {
  taskTitle: string;
  initialText: string;
  grade?: GradeValue | null;
  onUpdateGrade?: (grade: GradeValue | null) => void;
  onSave: (formattedText: string) => void;
  onClose: () => void;
  studentSurahRatings?: Record<number, SurahMemorizationStatus>;
  onUpdateSurahStatus?: (surahNumber: number, status: SurahMemorizationStatus) => void;
  isTeacherMode?: boolean;
  currentTaskType?: 'hifz' | 'murajaa' | 'third';
  onSelectTaskType?: (type: 'hifz' | 'murajaa' | 'third') => void;
}

interface HistorySnapshot {
  isFreeWriting: boolean;
  freeText: string;
  selectedSurahNumber: number;
  fromAyah: number;
  toAyah: number;
  formattedText: string;
  surahStatus?: { surahNumber: number; status: SurahMemorizationStatus };
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'pending';

export const InlineHomeworkEditor: React.FC<InlineHomeworkEditorProps> = ({
  taskTitle,
  initialText,
  grade,
  onUpdateGrade,
  onSave,
  onClose,
  studentSurahRatings,
  onUpdateSurahStatus,
  isTeacherMode = false,
  currentTaskType,
}) => {
  const activeTaskType: 'hifz' | 'murajaa' | 'third' = (() => {
    if (currentTaskType) return currentTaskType;
    const lower = (taskTitle || '').toLowerCase();
    if (lower.includes('read') || lower.includes('home') || lower.includes('3rd') || taskTitle.includes('قراءة')) {
      return 'third';
    }
    if (lower.includes('review') || taskTitle.includes('مراجعة')) {
      return 'murajaa';
    }
    return 'hifz';
  })();
  const [isFreeWriting, setIsFreeWriting] = useState<boolean>(false);
  const [freeText, setFreeText] = useState<string>('');
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(56);
  const [fromAyah, setFromAyah] = useState<number>(1);
  const [toAyah, setToAyah] = useState<number>(16);

  // Dropdown state: only one open at a time
  const [openDropdown, setOpenDropdown] = useState<'surah' | 'status' | 'from' | 'to' | null>(null);
  const [surahSearch, setSurahSearch] = useState<string>('');

  // Autosave and Undo states
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [undoSnapshot, setUndoSnapshot] = useState<HistorySnapshot | null>(null);
  const [undoExpiresAt, setUndoExpiresAt] = useState<number>(0);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);

  const lastPersistedTextRef = useRef<string>(initialText);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const savedTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Refs for dialog & triggers
  const dialogRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const surahTriggerRef = useRef<HTMLButtonElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const fromTriggerRef = useRef<HTMLButtonElement>(null);
  const toTriggerRef = useRef<HTMLButtonElement>(null);
  const gradeSliderRef = useRef<HTMLDivElement>(null);
  const isDraggingGradeRef = useRef<boolean>(false);

  // Refs for dropdown scrolling
  const surahListRef = useRef<HTMLDivElement>(null);
  const currentSurahItemRef = useRef<HTMLButtonElement>(null);
  const fromListRef = useRef<HTMLDivElement>(null);
  const currentFromItemRef = useRef<HTMLButtonElement>(null);
  const toListRef = useRef<HTMLDivElement>(null);
  const currentToItemRef = useRef<HTMLButtonElement>(null);

  // Coordinates for anchored dropdown
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpwards: boolean;
  } | null>(null);

  const currentSurah: QuranSurah =
    QURAN_SURAHS.find((s) => s.number === selectedSurahNumber) || QURAN_SURAHS[55]; // default Al-Waqiah (56)

  // Active surah number for status
  const detectedSurah = isFreeWriting ? getSurahFromHomework(freeText) : null;
  const activeSurahNumber = isFreeWriting
    ? (detectedSurah?.number || selectedSurahNumber)
    : selectedSurahNumber;

  const currentStatus: SurahMemorizationStatus =
    studentSurahRatings?.[activeSurahNumber] || 'not_memorized';
  const currentStatusMeta = getSurahStatusMeta(currentStatus);

  // Parse existing text on mount
  useEffect(() => {
    lastPersistedTextRef.current = initialText;
    const parsed = parseQuranHomework(initialText);
    if (parsed) {
      const validSurahNum = Math.max(1, Math.min(114, parsed.surahNumber));
      const minAyah = Math.min(parsed.fromAyah, parsed.toAyah);
      const maxAyah = Math.max(parsed.fromAyah, parsed.toAyah);
      setSelectedSurahNumber(validSurahNum);
      setFromAyah(minAyah);
      setToAyah(maxAyah);
      setFreeText(initialText);
      setIsFreeWriting(false);
    } else if (initialText && initialText.trim()) {
      setFreeText(initialText);
      setIsFreeWriting(true);
    } else {
      setSelectedSurahNumber(56);
      setFromAyah(1);
      setToAyah(16);
      setFreeText('');
      setIsFreeWriting(false);
    }
  }, [initialText]);

  // Lock body scrolling while modal is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Timer to clear undo snapshot after 5 seconds
  useEffect(() => {
    if (!undoSnapshot || !undoExpiresAt) return;
    const remaining = undoExpiresAt - Date.now();
    if (remaining <= 0) {
      setUndoSnapshot(null);
      return;
    }
    const timer = setTimeout(() => {
      setUndoSnapshot(null);
    }, remaining);
    return () => clearTimeout(timer);
  }, [undoSnapshot, undoExpiresAt]);

  // Helper to revert UI if write fails
  const revertToSnapshot = (snap: HistorySnapshot) => {
    setIsFreeWriting(snap.isFreeWriting);
    setFreeText(snap.freeText);
    setSelectedSurahNumber(snap.selectedSurahNumber);
    setFromAyah(snap.fromAyah);
    setToAyah(snap.toAyah);
    if (snap.surahStatus) {
      onUpdateSurahStatus?.(snap.surahStatus.surahNumber, snap.surahStatus.status);
    }
  };

  // Perform atomic write and update status chip
  const performWrite = (textToSave: string, previousStateSnapshot?: HistorySnapshot) => {
    if (textToSave === lastPersistedTextRef.current) {
      return;
    }

    if (previousStateSnapshot) {
      setUndoSnapshot(previousStateSnapshot);
      setUndoExpiresAt(Date.now() + 5000);
    }

    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setSaveStatus(isOnline ? 'saving' : 'pending');

    try {
      onSave(textToSave);
      lastPersistedTextRef.current = textToSave;
      setLastFailedText(null);
      setSaveStatus(isOnline ? 'saved' : 'pending');

      if (savedTimeoutRef.current) clearTimeout(savedTimeoutRef.current);
      savedTimeoutRef.current = setTimeout(() => {
        setSaveStatus('idle');
      }, 1500);
    } catch (err) {
      console.error('Autosave write failed:', err);
      if (previousStateSnapshot) {
        revertToSnapshot(previousStateSnapshot);
      }
      setLastFailedText(textToSave);
      setSaveStatus('error');
    }
  };

  // Flush any pending debounced free text write
  const flushFreeText = (textToFlush?: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const text = textToFlush !== undefined ? textToFlush : freeText;
    const trimmed = text.trim();
    if (trimmed !== lastPersistedTextRef.current) {
      const snapshot: HistorySnapshot = {
        isFreeWriting: true,
        freeText: lastPersistedTextRef.current,
        selectedSurahNumber,
        fromAyah,
        toAyah,
        formattedText: lastPersistedTextRef.current,
      };
      performWrite(trimmed, snapshot);
    }
  };

  // Input change with 500ms debounce
  const handleFreeTextChange = (newText: string) => {
    setFreeText(newText);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      flushFreeText(newText);
    }, 500);
  };

  // Close handler: flush pending debounced text first, then close
  const handleClose = () => {
    if (isFreeWriting) {
      flushFreeText();
    }
    onClose();
  };

  // Keyboard navigation & Escape handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdown) {
          setOpenDropdown(null);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDropdown]);

  // Update anchored position when open dropdown changes
  const updateDropdownCoords = (type: 'surah' | 'status' | 'from' | 'to') => {
    let trigger: HTMLElement | null = null;
    let minWidth = 96;
    const dropdownHeight = type === 'surah' ? Math.min(350, window.innerHeight - 96) : 288;

    if (type === 'surah') {
      trigger = surahTriggerRef.current;
      const dialogRect = dialogRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const targetWidth = Math.min(
        viewportWidth - 16,
        Math.max(dialogRect ? dialogRect.width - 8 : 340, 320)
      );
      const left = dialogRect
        ? Math.max(8, Math.min(viewportWidth - targetWidth - 8, dialogRect.left + (dialogRect.width - targetWidth) / 2))
        : Math.max(8, (viewportWidth - targetWidth) / 2);
      const spaceBelow = viewportHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUpwards = spaceBelow < 260 && spaceAbove > spaceBelow;
      const top = openUpwards
        ? Math.max(8, rect.top - dropdownHeight - 6)
        : Math.min(viewportHeight - dropdownHeight - 8, rect.bottom + 6);
      setDropdownCoords({ top, left, width: targetWidth, openUpwards });
      return;
    } else if (type === 'status') {
      trigger = statusTriggerRef.current;
      minWidth = 180;
    } else if (type === 'from') {
      trigger = fromTriggerRef.current;
      minWidth = 96;
    } else if (type === 'to') {
      trigger = toTriggerRef.current;
      minWidth = 96;
    }

    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpwards = spaceBelow < dropdownHeight && spaceAbove > spaceBelow;

    const top = openUpwards
      ? Math.max(8, rect.top - dropdownHeight - 4)
      : Math.min(viewportHeight - dropdownHeight - 8, rect.bottom + 4);

    const width = Math.max(minWidth, rect.width);
    let left = rect.left;
    if (left + width > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - width - 8);
    }

    setDropdownCoords({ top, left, width, openUpwards });
  };

  const toggleDropdown = (type: 'surah' | 'status' | 'from' | 'to') => {
    if (openDropdown === type) {
      setOpenDropdown(null);
    } else {
      updateDropdownCoords(type);
      setOpenDropdown(type);
      if (type === 'surah') {
        setSurahSearch('');
      }
    }
  };

  // Keep dropdown anchored on resize / scroll
  useEffect(() => {
    if (!openDropdown) return;
    const handleReposition = () => {
      updateDropdownCoords(openDropdown);
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [openDropdown]);

  // Scroll dropdown list so current surah is centered (showing ~7 before and ~7 after in 3-col grid),
  // and from/to lists scroll current item cleanly into view.
  useEffect(() => {
    if (openDropdown === 'surah') {
      requestAnimationFrame(() => {
        if (currentSurahItemRef.current && surahListRef.current) {
          const container = surahListRef.current;
          const item = currentSurahItemRef.current;
          const containerRect = container.getBoundingClientRect();
          const itemRect = item.getBoundingClientRect();
          const itemTopInContainer = (itemRect.top - containerRect.top) + container.scrollTop;
          container.scrollTop = Math.max(
            0,
            itemTopInContainer - container.clientHeight / 2 + itemRect.height / 2
          );
        }
      });
    } else if (openDropdown === 'from') {
      requestAnimationFrame(() => {
        if (currentFromItemRef.current && fromListRef.current) {
          const container = fromListRef.current;
          const item = currentFromItemRef.current;
          const containerRect = container.getBoundingClientRect();
          const itemRect = item.getBoundingClientRect();
          const itemTopInContainer = (itemRect.top - containerRect.top) + container.scrollTop;
          container.scrollTop = Math.max(0, itemTopInContainer - container.clientHeight / 2 + itemRect.height / 2);
        }
      });
    } else if (openDropdown === 'to') {
      requestAnimationFrame(() => {
        if (currentToItemRef.current && toListRef.current) {
          const container = toListRef.current;
          const item = currentToItemRef.current;
          const containerRect = container.getBoundingClientRect();
          const itemRect = item.getBoundingClientRect();
          const itemTopInContainer = (itemRect.top - containerRect.top) + container.scrollTop;
          container.scrollTop = Math.max(0, itemTopInContainer - container.clientHeight / 2 + itemRect.height / 2);
        }
      });
    }
  }, [openDropdown]);

  // Filter surahs by Arabic name ignoring diacritics and hamza variants
  const filteredSurahs = QURAN_SURAHS.filter((s) => {
    if (!surahSearch.trim()) return true;
    const normQ = normalizeArabicName(surahSearch);
    const normS = normalizeArabicName(s.arabicName);
    return normS.includes(normQ);
  });

  // Action: Choose Surah -> writes surah + From=1 + To=totalAyahs together immediately
  const handleSelectSurah = (surahNum: number) => {
    const surah = QURAN_SURAHS.find((s) => s.number === surahNum);
    if (!surah) return;
    const maxAyah = surah.ayahCount;

    if (surahNum === selectedSurahNumber && fromAyah === 1 && toAyah === maxAyah && !isFreeWriting) {
      setOpenDropdown(null);
      return;
    }

    const prevSnapshot: HistorySnapshot = {
      isFreeWriting,
      freeText,
      selectedSurahNumber,
      fromAyah,
      toAyah,
      formattedText: lastPersistedTextRef.current,
    };

    setSelectedSurahNumber(surahNum);
    setFromAyah(1);
    setToAyah(maxAyah);
    setIsFreeWriting(false);
    setOpenDropdown(null);
    surahTriggerRef.current?.focus();

    const formatted = formatQuranHomework(surah.arabicName, 1, maxAyah, maxAyah);
    performWrite(formatted, prevSnapshot);
  };

  // Action: Choose From -> apply rules, persist valid corrected values immediately
  const handleSelectFrom = (val: number) => {
    let newFrom = val;
    let newTo = toAyah;
    if (newFrom > newTo) {
      newTo = newFrom;
    }
    newTo = Math.min(newTo, currentSurah.ayahCount);
    newFrom = Math.min(newFrom, currentSurah.ayahCount);

    if (newFrom === fromAyah && newTo === toAyah && !isFreeWriting) {
      setOpenDropdown(null);
      return;
    }

    const prevSnapshot: HistorySnapshot = {
      isFreeWriting,
      freeText,
      selectedSurahNumber,
      fromAyah,
      toAyah,
      formattedText: lastPersistedTextRef.current,
    };

    setFromAyah(newFrom);
    setToAyah(newTo);
    setIsFreeWriting(false);
    setOpenDropdown(null);
    fromTriggerRef.current?.focus();

    const formatted = formatQuranHomework(currentSurah.arabicName, newFrom, newTo, currentSurah.ayahCount);
    performWrite(formatted, prevSnapshot);
  };

  // Action: Choose To -> apply rules, persist valid corrected values immediately
  const handleSelectTo = (val: number) => {
    let newTo = val;
    let newFrom = fromAyah;
    if (newTo < newFrom) {
      newFrom = newTo;
    }
    newTo = Math.min(newTo, currentSurah.ayahCount);
    newFrom = Math.max(1, newFrom);

    if (newFrom === fromAyah && newTo === toAyah && !isFreeWriting) {
      setOpenDropdown(null);
      return;
    }

    const prevSnapshot: HistorySnapshot = {
      isFreeWriting,
      freeText,
      selectedSurahNumber,
      fromAyah,
      toAyah,
      formattedText: lastPersistedTextRef.current,
    };

    setFromAyah(newFrom);
    setToAyah(newTo);
    setIsFreeWriting(false);
    setOpenDropdown(null);
    toTriggerRef.current?.focus();

    const formatted = formatQuranHomework(currentSurah.arabicName, newFrom, newTo, currentSurah.ayahCount);
    performWrite(formatted, prevSnapshot);
  };

  // Action: Choose Status -> writes status immediately
  const handleSelectStatus = (statusValue: SurahMemorizationStatus) => {
    if (statusValue === currentStatus) {
      setOpenDropdown(null);
      return;
    }

    const prevSnapshot: HistorySnapshot = {
      isFreeWriting,
      freeText,
      selectedSurahNumber,
      fromAyah,
      toAyah,
      formattedText: lastPersistedTextRef.current,
      surahStatus: { surahNumber: activeSurahNumber, status: currentStatus },
    };

    setOpenDropdown(null);
    statusTriggerRef.current?.focus();

    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setSaveStatus(isOnline ? 'saving' : 'pending');

    try {
      onUpdateSurahStatus?.(activeSurahNumber, statusValue);
      setUndoSnapshot(prevSnapshot);
      setUndoExpiresAt(Date.now() + 5000);
      setSaveStatus(isOnline ? 'saved' : 'pending');

      if (savedTimeoutRef.current) clearTimeout(savedTimeoutRef.current);
      savedTimeoutRef.current = setTimeout(() => {
        setSaveStatus('idle');
      }, 1500);
    } catch (err) {
      console.error('Status update failed:', err);
      setSaveStatus('error');
    }
  };

  const isFullSurah = fromAyah === 1 && toAyah === currentSurah.ayahCount;

  // Action: Grade change
  const handleGradeChange = (newGrade: GradeValue | null) => {
    if (!isTeacherMode) return;
    onUpdateGrade?.(newGrade);
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setSaveStatus(isOnline ? 'saved' : 'pending');
    if (savedTimeoutRef.current) clearTimeout(savedTimeoutRef.current);
    savedTimeoutRef.current = setTimeout(() => {
      setSaveStatus('idle');
    }, 1500);
  };

  // Action: Full Surah button -> writes immediately
  const handleToggleFullSurah = () => {
    const prevSnapshot: HistorySnapshot = {
      isFreeWriting,
      freeText,
      selectedSurahNumber,
      fromAyah,
      toAyah,
      formattedText: lastPersistedTextRef.current,
    };

    let newFrom = 1;
    let newTo = currentSurah.ayahCount;
    if (isFullSurah) {
      newTo = Math.min(16, currentSurah.ayahCount);
    }

    setFromAyah(newFrom);
    setToAyah(newTo);
    setIsFreeWriting(false);

    const formatted = formatQuranHomework(currentSurah.arabicName, newFrom, newTo, currentSurah.ayahCount);
    performWrite(formatted, prevSnapshot);
  };

  // Action: Undo
  const handleUndo = () => {
    if (!undoSnapshot) return;
    const snap = undoSnapshot;
    setUndoSnapshot(null);
    setUndoExpiresAt(0);

    setIsFreeWriting(snap.isFreeWriting);
    setFreeText(snap.freeText);
    setSelectedSurahNumber(snap.selectedSurahNumber);
    setFromAyah(snap.fromAyah);
    setToAyah(snap.toAyah);

    if (snap.surahStatus) {
      onUpdateSurahStatus?.(snap.surahStatus.surahNumber, snap.surahStatus.status);
    }

    onSave(snap.formattedText);
    lastPersistedTextRef.current = snap.formattedText;

    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setSaveStatus(isOnline ? 'saved' : 'pending');
    if (savedTimeoutRef.current) clearTimeout(savedTimeoutRef.current);
    savedTimeoutRef.current = setTimeout(() => {
      setSaveStatus('idle');
    }, 1500);
  };

  // Action: Retry failed write
  const handleRetry = () => {
    if (!lastFailedText) return;
    performWrite(lastFailedText);
  };

  // Action: Mode toggle (Quran picker <-> Custom text)
  const handleToggleMode = () => {
    if (isFreeWriting) {
      flushFreeText();
      setIsFreeWriting(false);
      const formatted = formatQuranHomework(
        currentSurah.arabicName,
        fromAyah,
        toAyah,
        currentSurah.ayahCount
      );
      performWrite(formatted);
    } else {
      setIsFreeWriting(true);
    }
  };

  // Numbers 1 to total ayahs
  const ayahNumbers = Array.from({ length: currentSurah.ayahCount }, (_, i) => i + 1);

  const GRADE_STEPS: GradeValue[] = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  const resolveGradeFromPointer = (clientX: number): GradeValue | null => {
    const track = gradeSliderRef.current;
    if (!track) return null;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const stepIndex = Math.round(ratio * (GRADE_STEPS.length - 1));
    return GRADE_STEPS[stepIndex];
  };

  const renderInlineGrades = () => {
    if (activeTaskType === 'third') return null;
    const isUnset = grade === null || grade === undefined;
    const activeStyle = getGradeBadgeStyle(grade ?? null);
    const thumbPercent = isUnset ? 0 : ((grade - 10) / 90) * 100;

    return (
      <div className="bg-white border border-[#E4DCC8] rounded-[16px] p-3 space-y-2.5 shadow-2xs">
        {/* Top live grade badge: icon + number with instant color/icon update */}
        <div
          className={`w-full h-14 rounded-[14px] flex items-center justify-center gap-2.5 transition-colors duration-150 ${activeStyle.bg} ${activeStyle.text}`}
          dir="ltr"
          aria-live="polite"
        >
          {isUnset ? (
            <span className="text-sm sm:text-base font-semibold opacity-80" dir="rtl">
              — بدون تقييم
            </span>
          ) : (
            <>
              <span className="text-[20px] leading-none shrink-0">{activeStyle.icon}</span>
              <span className="text-[28px] font-bold tabular-nums leading-none">
                {activeStyle.score}
              </span>
            </>
          )}
        </div>

        {/* Interactive Slider (10 on left -> 100 on right) */}
        <div className="pt-1 select-none" dir="ltr">
          <div
            className={`relative h-8 flex items-center touch-none ${
              isTeacherMode ? 'cursor-pointer' : 'cursor-default opacity-80'
            }`}
            onPointerDown={(e) => {
              if (!isTeacherMode) return;
              e.preventDefault();
              isDraggingGradeRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              const nextVal = resolveGradeFromPointer(e.clientX);
              if (nextVal !== null && nextVal !== grade) {
                handleGradeChange(nextVal);
              }
            }}
            onPointerMove={(e) => {
              if (!isTeacherMode || !isDraggingGradeRef.current) return;
              const nextVal = resolveGradeFromPointer(e.clientX);
              if (nextVal !== null && nextVal !== grade) {
                handleGradeChange(nextVal);
              }
            }}
            onPointerUp={(e) => {
              if (isDraggingGradeRef.current) {
                isDraggingGradeRef.current = false;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }
            }}
            onPointerCancel={() => {
              isDraggingGradeRef.current = false;
            }}
          >
            {/* Full-width grey track line */}
            <div className="w-full h-1.5 rounded-full bg-[#E5E7EB]" />

            {/* Inset reference container aligned to centers of 10..100 grid columns (5% inset each side) */}
            <div
              ref={gradeSliderRef}
              className="absolute inset-y-0 left-[5%] right-[5%] flex items-center pointer-events-none"
            >
              {!isUnset && (
                <div
                  style={{ left: `${thumbPercent}%` }}
                  className="absolute -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-[#C7CCD4] shadow-sm transition-[left] duration-75"
                />
              )}
            </div>

            {/* Accessible range input for keyboard navigation */}
            <input
              type="range"
              min={10}
              max={100}
              step={10}
              disabled={!isTeacherMode}
              value={isUnset ? 50 : grade}
              aria-label="الدرجة"
              aria-valuetext={isUnset ? 'بدون تقييم' : String(grade)}
              onChange={(e) => handleGradeChange(Number(e.target.value) as GradeValue)}
              className="sr-only"
            />
          </div>

          {/* Clickable numbers underneath (10 on left -> 100 on right) */}
          <div className="grid grid-cols-10 items-center mt-0.5" dir="ltr">
            {GRADE_STEPS.map((val) => {
              const isSelected = grade === val;
              return (
                <button
                  key={`grade-num-${val}`}
                  type="button"
                  disabled={!isTeacherMode}
                  onClick={() => handleGradeChange(val)}
                  aria-pressed={isSelected}
                  className={`py-1 text-center text-[12px] sm:text-[13px] tabular-nums leading-none transition-colors select-none ${
                    isSelected
                      ? 'font-bold text-[#111827] underline decoration-2 underline-offset-4'
                      : 'font-medium text-[#1F2A3D] hover:text-[#0E5C56]'
                  } ${isTeacherMode ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-width "بدون تقييم" button */}
        <button
          type="button"
          disabled={!isTeacherMode}
          onClick={() => handleGradeChange(null)}
          aria-pressed={isUnset}
          className={`w-full h-10 rounded-[12px] text-sm font-medium border transition-all select-none ${
            isUnset
              ? 'bg-[#F3F4F6] text-[#1F2A3D] border-[#9CA3AF]'
              : 'bg-white text-[#5B6478] border-[#D3CDBB] hover:bg-[#F8F8F8]'
          } ${isTeacherMode ? 'cursor-pointer active:scale-[0.99]' : 'cursor-default'}`}
          dir="rtl"
        >
          بدون تقييم
        </button>
      </div>
    );
  };

  return createPortal(
    <div
      ref={backdropRef}
      id="homework-dialog-backdrop"
      onClick={(e) => {
        if (e.target === backdropRef.current) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/45 animate-fade-in select-none"
      style={{
        backdropFilter: 'blur(2px)',
        WebkitBackdropFilter: 'blur(2px)',
      }}
    >
      {/* Centered Modal Dialog (No CSS transform in resting state) */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="homework-dialog-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(calc(100% - 24px), 420px)',
          maxHeight: '90dvh',
          backgroundColor: '#F8F5EC',
          border: '1px solid #E4DCC8',
          borderRadius: '20px',
          boxShadow: '0 10px 30px rgba(0,0,0,.25)',
          padding: '12px 14px 14px',
        }}
        className="flex flex-col overflow-hidden relative text-[#1F2A3D] font-sans antialiased"
        dir="ltr"
      >
        {/* Header Row (auto-detected task title on left; status chip, pencil button, X button on right) */}
        <div className="flex items-center justify-between border-b border-[#E4DCC8] pb-2 mb-2.5 shrink-0 select-none">
          {/* Left: Book icon + Title */}
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <BookOpen className="w-4 h-4 text-[#B8860B] shrink-0" />
            <h2
              id="homework-dialog-title"
              className="font-bold text-sm sm:text-base text-[#0E5C56] leading-none truncate"
            >
              {activeTaskType === 'third'
                ? 'just Reading'
                : activeTaskType === 'murajaa'
                ? 'Review (مراجعة)'
                : activeTaskType === 'hifz'
                ? 'Hifz (حفظ)'
                : taskTitle}
            </h2>
          </div>

          {/* Right: In exact order [status chip, pencil button, X button] */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Status chip with reserved width so header never shifts */}
            <div
              aria-live="polite"
              className="min-w-[84px] h-7 flex items-center justify-end"
            >
              {saveStatus === 'error' ? (
                <div className="h-7 px-2 bg-[#FCEBEB] text-[#791F1F] rounded-full flex items-center gap-1 text-[12px] font-semibold border border-[#791F1F]/20">
                  <span>Not saved</span>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="underline font-bold hover:opacity-80 cursor-pointer ml-1"
                  >
                    Retry
                  </button>
                </div>
              ) : saveStatus === 'saving' ? (
                <div className="h-7 px-2.5 bg-[#FAEEDA] text-[#633806] rounded-full flex items-center gap-1.5 text-[12px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#633806] animate-pulse" />
                  <span>Saving...</span>
                </div>
              ) : saveStatus === 'pending' ? (
                <div className="h-7 px-2.5 bg-[#FAEEDA] text-[#633806] rounded-full flex items-center gap-1 text-[12px] font-semibold">
                  <span>Will sync</span>
                </div>
              ) : (saveStatus === 'saved' || undoSnapshot) ? (
                <div className="h-7 px-2.5 bg-[#E1F5EE] text-[#085041] rounded-full flex items-center gap-1 text-[13px] font-medium transition-all shadow-2xs">
                  <Check className="w-3.5 h-3.5 stroke-[2.5] text-[#085041] shrink-0" />
                  <span>Saved</span>
                  {undoSnapshot && (
                    <button
                      type="button"
                      onClick={handleUndo}
                      className="underline text-[12px] font-bold ml-1 text-[#085041] hover:text-[#063d31] cursor-pointer"
                    >
                      Undo
                    </button>
                  )}
                </div>
              ) : null}
            </div>

            {/* Pencil button (toggles custom text) */}
            <button
              type="button"
              onClick={handleToggleMode}
              aria-label={isFreeWriting ? 'Switch to Quran Picker' : 'Switch to Custom Text'}
              title={isFreeWriting ? 'Switch to Quran Picker' : 'Switch to Custom Text'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isFreeWriting
                  ? 'bg-[#156E67] text-white border-[#156E67]'
                  : 'bg-white text-gray-600 border-[#E4DCC8] hover:bg-gray-50'
              }`}
            >
              <Edit3 className="w-4 h-4" />
            </button>

            {/* X button (36px+, closes dialog, flushes pending write) */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              title="Close"
              className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-gray-500 hover:text-gray-800 hover:bg-black/5 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0E5C56]/30"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dialog Body (scrolls internally on small screens) */}
        <div
          className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5 pb-0.5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {isFreeWriting ? (
            /* Custom Text Input Mode */
            <div className="space-y-2.5 py-0.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={freeText}
                  onChange={(e) => handleFreeTextChange(e.target.value)}
                  onBlur={() => flushFreeText()}
                  placeholder="اكتب نص الواجب المخصص (مثال: مراجعة الجزء 28)..."
                  className="flex-1 min-w-0 bg-white border border-[#D3CDBB] rounded-[12px] px-3.5 py-2.5 text-sm font-bold text-[#1F2A3D] focus:outline-none focus:ring-2 focus:ring-[#156E67]/40 text-right shadow-2xs"
                  dir="auto"
                  autoFocus
                />
                {detectedSurah && activeTaskType !== 'third' && (
                  <button
                    type="button"
                    ref={statusTriggerRef}
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'status'}
                    onClick={() => toggleDropdown('status')}
                    style={{
                      backgroundColor: currentStatusMeta.bgColor,
                      color: currentStatusMeta.textColor,
                    }}
                    className="h-[44px] px-2.5 border border-black/15 rounded-[12px] flex items-center gap-1.5 cursor-pointer hover:brightness-95 transition-all shrink-0 shadow-2xs"
                  >
                    <span className="text-xs font-bold truncate max-w-[96px]">
                      {currentStatusMeta.shortLabel}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  </button>
                )}
              </div>

              {renderInlineGrades()}
            </div>
          ) : (
            /* Quran Picker Mode */
            <>
              {/* Row 1: Large Surah Name + Smaller Status-Colored Dropdown on same line */}
              <div className="flex items-center gap-2 w-full">
                {/* Large Surah Trigger */}
                <button
                  type="button"
                  ref={surahTriggerRef}
                  aria-haspopup="listbox"
                  aria-expanded={openDropdown === 'surah'}
                  onClick={() => toggleDropdown('surah')}
                  className="flex-1 min-w-0 h-[52px] bg-white border border-[#D3CDBB] rounded-[12px] px-3.5 flex items-center justify-between shadow-2xs cursor-pointer hover:border-[#156E67] focus:outline-none focus:ring-2 focus:ring-[#156E67]/30 transition-all select-none"
                >
                  <span className="text-[22px] sm:text-[24px] font-bold text-[#1F2A3D] truncate leading-none" dir="rtl">
                    {currentSurah.arabicName}
                  </span>
                  <ChevronDown className="w-4 h-4 text-gray-500 shrink-0 ml-2" />
                </button>

                {/* Smaller Status Dropdown colored by selected status (hidden for just Reading) */}
                {activeTaskType !== 'third' && (
                  <button
                    type="button"
                    ref={statusTriggerRef}
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'status'}
                    onClick={() => toggleDropdown('status')}
                    style={{
                      backgroundColor: currentStatusMeta.bgColor,
                      color: currentStatusMeta.textColor,
                    }}
                    className="h-[46px] max-w-[138px] border border-black/15 rounded-[12px] px-2.5 flex items-center justify-between gap-1.5 shadow-2xs cursor-pointer hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-[#156E67]/30 transition-all shrink-0 select-none"
                  >
                    <span className="text-xs font-bold truncate">
                      {currentStatusMeta.shortLabel}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  </button>
                )}
              </div>

              {/* Row 2: Ayah range (From smaller on LEFT -> To larger on RIGHT, LTR) */}
              <div className="flex items-end gap-2 w-full" dir="ltr">
                {/* From (smaller) */}
                <div className="flex-1 flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#5B6478] px-1">From</span>
                  <button
                    type="button"
                    ref={fromTriggerRef}
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'from'}
                    onClick={() => toggleDropdown('from')}
                    className="w-full h-[46px] bg-white border border-[#D3CDBB] rounded-[12px] px-3 flex items-center justify-between shadow-2xs cursor-pointer hover:border-[#156E67] focus:outline-none focus:ring-2 focus:ring-[#156E67]/30 transition-all"
                  >
                    <span className="flex-1 text-center text-[19px] font-semibold text-[#1F2A3D] tabular-nums">
                      {fromAyah}
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                  </button>
                </div>

                {/* Arrow */}
                <div className="shrink-0 h-[46px] flex items-center justify-center">
                  <ArrowRight className="w-4 h-4 text-[#0E5C56]" />
                </div>

                {/* To (larger) */}
                <div className="flex-1 flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#5B6478] px-1">To</span>
                  <button
                    type="button"
                    ref={toTriggerRef}
                    aria-haspopup="listbox"
                    aria-expanded={openDropdown === 'to'}
                    onClick={() => toggleDropdown('to')}
                    className="w-full h-[46px] bg-white border border-[#D3CDBB] rounded-[12px] px-3 flex items-center justify-between shadow-2xs cursor-pointer hover:border-[#156E67] focus:outline-none focus:ring-2 focus:ring-[#156E67]/30 transition-all"
                  >
                    <span className="flex-1 text-center text-[19px] font-semibold text-[#1F2A3D] tabular-nums">
                      {toAyah}
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Row 3: Only "السورة كاملة" button (Prev/Next removed) */}
              <div>
                <button
                  type="button"
                  onClick={handleToggleFullSurah}
                  className={`w-full h-[38px] px-3 border rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98] shadow-2xs ${
                    isFullSurah
                      ? 'bg-[#156E67] text-white border-[#156E67]'
                      : 'bg-white hover:bg-[#EAF6EE] text-[#0E5C56] border-[#D3CDBB]'
                  }`}
                >
                  <span>{isFullSurah ? 'السورة كاملة ✓' : 'السورة كاملة'}</span>
                </button>
              </div>

              {/* Row 4: Inline Grades Panel (hidden for just Reading) */}
              {renderInlineGrades()}
            </>
          )}
        </div>
      </div>

      {/* ==================== ANCHORED DROPDOWNS (PORTALED ABOVE DIALOG) ==================== */}
      {openDropdown && (
        <div
          className="fixed inset-0 z-[99999]"
          onClick={() => setOpenDropdown(null)}
        />
      )}

      {openDropdown && dropdownCoords && createPortal(
        <div
          role="listbox"
          style={{
            position: 'fixed',
            top: `${dropdownCoords.top}px`,
            left: `${dropdownCoords.left}px`,
            width: `${dropdownCoords.width}px`,
            maxHeight: openDropdown === 'surah' ? 'min(350px, calc(100dvh - 96px))' : '288px',
            zIndex: 100000,
            WebkitOverflowScrolling: 'touch',
          }}
          className="bg-white border border-[#D3CDBB] rounded-[14px] shadow-xl overflow-hidden flex flex-col animate-fade-in text-[#1F2A3D]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* SURAH DROPDOWN: 3-column grid in Mushaf order centered on current surah */}
          {openDropdown === 'surah' && (
            <>
              {/* Sticky Search Input */}
              <div className="sticky top-0 z-10 bg-white p-2 border-b border-[#D3CDBB]/60 shrink-0">
                <input
                  type="text"
                  value={surahSearch}
                  onChange={(e) => setSurahSearch(e.target.value)}
                  placeholder="ابحث عن سورة..."
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0E5C56] text-right"
                  dir="rtl"
                />
              </div>

              {/* 3-Column Grid of all 114 surahs in Mushaf order (RTL reading order) */}
              <div
                ref={surahListRef}
                dir="rtl"
                className="overflow-y-auto flex-1 relative p-2 grid grid-cols-3 gap-1.5 content-start"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {filteredSurahs.length === 0 ? (
                  <div className="col-span-3 py-8 text-center text-sm text-[#5B6478]">
                    لا توجد سورة مطابقة
                  </div>
                ) : (
                  filteredSurahs.map((s) => {
                    const isSelected = s.number === currentSurah.number;
                    return (
                      <button
                        key={`surah-${s.number}`}
                        ref={isSelected ? currentSurahItemRef : undefined}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => handleSelectSurah(s.number)}
                        className={`min-h-[48px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center text-center cursor-pointer transition-all select-none ${
                          isSelected
                            ? 'bg-[#0E5C56] text-white border-[#0E5C56] shadow-sm'
                            : 'bg-[#FAF8F3] hover:bg-[#E1F5EE] text-[#1F2A3D] border-[#E4DCC8]'
                        }`}
                      >
                        <span
                          className={`text-[10px] font-medium tabular-nums leading-none mb-0.5 ${
                            isSelected ? 'text-white/80' : 'text-[#5B6478]/75'
                          }`}
                        >
                          {s.number}
                        </span>
                        <span className="text-[13.5px] sm:text-[14px] font-bold leading-tight truncate max-w-full">
                          {s.arabicName}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* STATUS DROPDOWN */}
          {openDropdown === 'status' && (
            <div className="overflow-y-auto flex-1 divide-y divide-gray-100 p-1" style={{ WebkitOverflowScrolling: 'touch' }}>
              {SURAH_STATUS_OPTIONS.map((opt) => {
                const isSelected = opt.value === currentStatus;
                return (
                  <button
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    type="button"
                    onClick={() => handleSelectStatus(opt.value)}
                    className={`w-full min-h-[46px] h-12 px-3 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E1F5EE]' : 'hover:bg-[#F8F5EC]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs border border-black/10"
                        style={{ backgroundColor: opt.bgColor }}
                      />
                      <span className="text-xs sm:text-sm font-semibold text-[#1F2A3D]">
                        {opt.shortLabel}
                      </span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#0E5C56] stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* FROM AYAH DROPDOWN */}
          {openDropdown === 'from' && (
            <div ref={fromListRef} className="overflow-y-auto flex-1 divide-y divide-gray-100" style={{ WebkitOverflowScrolling: 'touch' }}>
              {ayahNumbers.map((num) => {
                const isSelected = num === fromAyah;
                return (
                  <button
                    key={`from-${num}`}
                    ref={isSelected ? currentFromItemRef : undefined}
                    role="option"
                    aria-selected={isSelected}
                    type="button"
                    onClick={() => handleSelectFrom(num)}
                    className={`w-full min-h-[46px] h-12 px-3 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E1F5EE]' : 'hover:bg-[#F8F5EC]'
                    }`}
                  >
                    <span className="text-[18px] font-medium text-[#1F2A3D] tabular-nums flex-1 text-center">
                      {num}
                    </span>
                    <div className="w-4 shrink-0 flex items-center justify-center">
                      {isSelected && <Check className="w-4 h-4 text-[#0E5C56] stroke-[2.5]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* TO AYAH DROPDOWN */}
          {openDropdown === 'to' && (
            <div ref={toListRef} className="overflow-y-auto flex-1 divide-y divide-gray-100" style={{ WebkitOverflowScrolling: 'touch' }}>
              {ayahNumbers.map((num) => {
                const isSelected = num === toAyah;
                return (
                  <button
                    key={`to-${num}`}
                    ref={isSelected ? currentToItemRef : undefined}
                    role="option"
                    aria-selected={isSelected}
                    type="button"
                    onClick={() => handleSelectTo(num)}
                    className={`w-full min-h-[46px] h-12 px-3 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E1F5EE]' : 'hover:bg-[#F8F5EC]'
                    }`}
                  >
                    <span className="text-[18px] font-medium text-[#1F2A3D] tabular-nums flex-1 text-center">
                      {num}
                    </span>
                    <div className="w-4 shrink-0 flex items-center justify-center">
                      {isSelected && <Check className="w-4 h-4 text-[#0E5C56] stroke-[2.5]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>,
    document.body
  );
};
