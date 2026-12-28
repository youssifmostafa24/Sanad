import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Layers, Trash2, BookOpen, X } from 'lucide-react';
import { Entry, GradeValue, SurahMemorizationStatus } from '../types';
import { getWeekdayShort, getDayOfMonth, formatLocalDate } from '../utils/dateUtils';
import { GradeBadge } from './GradeBadge';
import { OnTimeBadge } from './OnTimeBadge';
import { InlineHomeworkEditor } from './InlineHomeworkEditor';
import {
  normalizeQuranHomeworkText,
  parseQuranHomework,
  parseHomeworkDisplay,
  getSurahFromHomework,
  QuranSurah,
  toArabicIndicDigits,
} from '../data/quranSurahs';

const REFERENCE_SURAH_TEXT = 'الممتحنة';
const KASHIDA = '\u0640';
const NON_CONNECTING_AFTER = new Set([
  'ا', 'أ', 'إ', 'آ', 'ٱ',
  'د', 'ذ', 'ر', 'ز',
  'و', 'ؤ', 'ة', 'ء', 'ى',
  ' ', '\u0640',
]);
const ALEF_FORMS = new Set(['ا', 'أ', 'إ', 'آ', 'ٱ']);
const DIACRITIC_RE = /[\u064B-\u065F\u0670]/;

let measureCanvasCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvasCtx) {
    const canvas = document.createElement('canvas');
    measureCanvasCtx = canvas.getContext('2d');
  }
  return measureCanvasCtx;
}

function getValidKashidaSlots(text: string): number[] {
  const slots: number[] = [];
  for (let i = 0; i < text.length - 1; i++) {
    const curr = text[i];
    if (NON_CONNECTING_AFTER.has(curr) || DIACRITIC_RE.test(curr)) continue;

    // Find next non-diacritic character
    let nextIdx = i + 1;
    while (nextIdx < text.length && DIACRITIC_RE.test(text[nextIdx])) {
      nextIdx++;
    }
    if (nextIdx >= text.length) continue;
    const next = text[nextIdx];
    if (next === ' ' || next === KASHIDA) continue;

    // Never insert kashida between Lam and Alef
    if (curr === 'ل' && ALEF_FORMS.has(next)) continue;

    slots.push(i);
  }
  return slots;
}

function buildKashidaString(text: string, counts: number[], slots: number[]): string {
  const insertAfter = new Map<number, number>();
  for (let s = 0; s < slots.length; s++) {
    if (counts[s] > 0) insertAfter.set(slots[s], counts[s]);
  }
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += text[i];
    const extra = insertAfter.get(i);
    if (extra) out += KASHIDA.repeat(extra);
  }
  return out;
}

interface KashidaSurahNameProps {
  name: string;
  className?: string;
  title?: string;
  onClick?: (e: React.MouseEvent) => void;
}

const KashidaSurahName: React.FC<KashidaSurahNameProps> = ({
  name,
  className = '',
  title,
  onClick,
}) => {
  const spanRef = useRef<HTMLSpanElement>(null);
  const [renderState, setRenderState] = useState<{
    display: string;
    targetWidth: number | null;
    fontSizePx: number | null;
  }>({ display: name, targetWidth: null, fontSizePx: null });

  useEffect(() => {
    const compute = () => {
      const el = spanRef.current;
      const ctx = getMeasureCtx();
      if (!el || !ctx) {
        setRenderState({ display: name, targetWidth: null, fontSizePx: null });
        return;
      }

      // Measure using the element's base responsive font (temporarily ignore inline override)
      const prevFontSize = el.style.fontSize;
      el.style.fontSize = '';
      const cs = window.getComputedStyle(el);
      const fontSpec = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const baseFontPx = parseFloat(cs.fontSize) || 16;
      el.style.fontSize = prevFontSize;

      ctx.font = fontSpec;
      const targetWidth = ctx.measureText(REFERENCE_SURAH_TEXT).width;
      const baseWidth = ctx.measureText(name).width;

      if (targetWidth <= 0) {
        setRenderState({ display: name, targetWidth: null, fontSizePx: null });
        return;
      }

      // Case 1: Longer/wider than "الواقعة" -> shrink font slightly to stay on one line
      if (baseWidth > targetWidth + 0.5) {
        const scaled = Math.max(10.5, baseFontPx * (targetWidth / baseWidth));
        setRenderState({
          display: name,
          targetWidth,
          fontSizePx: scaled,
        });
        return;
      }

      // Case 2: Equal to "الواقعة"
      if (Math.abs(baseWidth - targetWidth) <= 0.5) {
        setRenderState({ display: name, targetWidth, fontSizePx: null });
        return;
      }

      // Case 3: Shorter than "الواقعة" -> add display-only kashida at valid positions
      const allSlots = getValidKashidaSlots(name);
      if (allSlots.length === 0) {
        // E.g. ص, ق — no valid connecting slot
        setRenderState({ display: name, targetWidth, fontSizePx: null });
        return;
      }

      // Prefer non-"ال" prefix slots when available, prioritizing rightmost/body slots naturally
      const nonPrefixSlots = allSlots.filter((idx) => !(idx === 1 && name[0] === 'ا' && name[1] === 'ل'));
      const preferredOrder = (nonPrefixSlots.length > 0 ? nonPrefixSlots : allSlots).slice().reverse();

      const counts = new Array(allSlots.length).fill(0);
      const slotIndexInAll = new Map<number, number>();
      allSlots.forEach((pos, idx) => slotIndexInAll.set(pos, idx));

      let bestDisplay = name;
      let currentWidth = baseWidth;
      const maxIterations = 24;

      // Measure a single kashida step so we never exceed the column width
      for (let iter = 0; iter < maxIterations; iter++) {
        if (currentWidth >= targetWidth - 1) break;

        const targetSlotPos = preferredOrder[iter % preferredOrder.length];
        const arrIdx = slotIndexInAll.get(targetSlotPos)!;
        counts[arrIdx] += 1;

        const candidate = buildKashidaString(name, counts, allSlots);
        const candidateWidth = ctx.measureText(candidate).width;

        if (candidateWidth > targetWidth) {
          // Stop before overflowing the column width
          counts[arrIdx] -= 1;
          break;
        }

        bestDisplay = candidate;
        currentWidth = candidateWidth;
      }

      setRenderState({
        display: bestDisplay,
        targetWidth,
        fontSizePx: null,
      });
    };

    compute();

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) compute();
      });
    }

    const handleResize = () => compute();
    window.addEventListener('resize', handleResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
    };
  }, [name]);

  return (
    <span
      ref={spanRef}
      onClick={onClick}
      dir="rtl"
      title={title}
      style={{
        width: renderState.targetWidth ? `${Math.ceil(renderState.targetWidth)}px` : undefined,
        fontSize: renderState.fontSizePx ? `${renderState.fontSizePx.toFixed(2)}px` : undefined,
      }}
      className={`flex-none text-left whitespace-nowrap overflow-hidden leading-tight ${className}`}
    >
      {renderState.display}
    </span>
  );
};

interface HomeworkRowProps {
  entry: Entry;
  isTeacherMode: boolean;
  isMostRecentUngraded: boolean;
  isSingleMostRecentInView: boolean;
  selectedMonthPrefix?: string;
  studentSurahRatings?: Record<number, SurahMemorizationStatus>;
  showOnTime?: boolean;
  showFocusScore?: boolean;
  focusScore?: number;
  isHighlighted?: boolean;
  onUpdateEntry: (updated: Entry) => void;
  onMoveEntryDate?: (entry: Entry, newDate: string) => boolean;
  onDeleteEntry: (entryId: string, entryDate?: string) => void;
  onDuplicateEntry?: (entry: Entry) => void;
  onUpdateSurahStatus?: (surahNumber: number, status: SurahMemorizationStatus) => void;
  onOpenSurahInMushaf?: (surahNumber: number) => void;
}

export const HomeworkRow: React.FC<HomeworkRowProps> = React.memo(({
  entry,
  isTeacherMode,
  isMostRecentUngraded,
  isSingleMostRecentInView,
  selectedMonthPrefix,
  studentSurahRatings,
  showOnTime = false,
  showFocusScore = false,
  focusScore = 95,
  isHighlighted = false,
  onUpdateEntry,
  onMoveEntryDate,
  onDeleteEntry,
  onUpdateSurahStatus,
  onOpenSurahInMushaf,
}) => {
  const weekday = getWeekdayShort(entry.date);
  const dayOfMonth = getDayOfMonth(entry.date);

  const cardBorder = 'bg-white';

  const [pickerTarget, setPickerTarget] = useState<'hifz' | 'murajaa' | 'third' | 'fourth' | null>(null);
  const [selectedSurahInfo, setSelectedSurahInfo] = useState<QuranSurah | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  // Day Actions Dropdown (anchored to whole date card)
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const actionsButtonRef = useRef<HTMLDivElement>(null);
  const actionsDropdownRef = useRef<HTMLDivElement>(null);
  const [actionsCoords, setActionsCoords] = useState<{ top: number; left: number } | null>(null);

  // Determine current active count of homeworks (up to 3 items)
  const hasThirdContent = Boolean(entry.thirdText && entry.thirdText.trim().length > 0);
  const activeCount: number =
    entry.homeworkCount && entry.homeworkCount >= 1 && entry.homeworkCount <= 3
      ? entry.homeworkCount
      : (hasThirdContent || (entry.thirdGrade !== undefined && entry.thirdGrade !== null))
      ? 3
      : 2;

  const updateActionsPosition = () => {
    if (!actionsButtonRef.current) return;
    const rect = actionsButtonRef.current.getBoundingClientRect();
    const dropdownWidth = 230;
    const dropdownHeight = isConfirmingDelete ? 260 : 220;

    let left = rect.left;
    if (left + dropdownWidth > window.innerWidth - 10) {
      left = window.innerWidth - dropdownWidth - 10;
    }
    if (left < 10) left = 10;

    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldOpenUpwards = spaceBelow < dropdownHeight && rect.top > dropdownHeight;
    const top = shouldOpenUpwards ? rect.top - dropdownHeight - 6 : rect.bottom + 6;

    setActionsCoords({
      top: Math.max(10, Math.min(window.innerHeight - dropdownHeight - 10, top)),
      left,
    });
  };

  useEffect(() => {
    if (!isActionsOpen) {
      setIsConfirmingDelete(false);
      setDateError(null);
      return;
    }
    updateActionsPosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        actionsButtonRef.current &&
        !actionsButtonRef.current.contains(target) &&
        actionsDropdownRef.current &&
        !actionsDropdownRef.current.contains(target)
      ) {
        setIsActionsOpen(false);
        setIsConfirmingDelete(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsActionsOpen(false);
        setIsConfirmingDelete(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', updateActionsPosition, true);
    window.addEventListener('resize', updateActionsPosition);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updateActionsPosition, true);
      window.removeEventListener('resize', updateActionsPosition);
    };
  }, [isActionsOpen, isConfirmingDelete]);

  const handlePickerSelect = (formattedText: string) => {
    if (pickerTarget === 'hifz') {
      handleHifzTextChange(formattedText);
    } else if (pickerTarget === 'murajaa') {
      handleMurajaaTextChange(formattedText);
    } else if (pickerTarget === 'third') {
      handleThirdTextChange(formattedText);
    } else if (pickerTarget === 'fourth') {
      handleFourthTextChange(formattedText);
    }
  };

  const handleHifzTextChange = (text: string) => {
    onUpdateEntry({ ...entry, hifzText: normalizeQuranHomeworkText(text) });
  };

  const handleHifzGradeChange = (grade: GradeValue | null) => {
    onUpdateEntry({ ...entry, hifzGrade: grade });
  };

  const handleMurajaaTextChange = (text: string) => {
    onUpdateEntry({ ...entry, murajaaText: normalizeQuranHomeworkText(text) });
  };

  const handleMurajaaGradeChange = (grade: GradeValue | null) => {
    onUpdateEntry({ ...entry, murajaaGrade: grade });
  };

  const handleThirdTextChange = (text: string) => {
    onUpdateEntry({ ...entry, thirdText: normalizeQuranHomeworkText(text) });
  };

  const handleThirdGradeChange = (grade: GradeValue | null) => {
    onUpdateEntry({ ...entry, thirdGrade: grade });
  };

  const handleFourthTextChange = (text: string) => {
    onUpdateEntry({ ...entry, fourthText: normalizeQuranHomeworkText(text) });
  };

  const handleFourthGradeChange = (grade: GradeValue | null) => {
    onUpdateEntry({ ...entry, fourthGrade: grade });
  };

  const handleSetHomeworkCount = (newCount: number) => {
    const validCount = Math.min(3, Math.max(1, newCount));
    const updated: Entry = { ...entry, homeworkCount: validCount };
    if (validCount >= 2 && updated.murajaaText === undefined) {
      updated.murajaaText = '';
      updated.murajaaGrade = null;
    }
    if (validCount >= 3 && updated.thirdText === undefined) {
      updated.thirdText = '';
      updated.thirdGrade = null;
    }
    onUpdateEntry(updated);
  };

  const isThirdDone = entry.thirdGrade === 100 || entry.thirdGrade === 1;

  const handleToggleThirdDone = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isTeacherMode) return;
    onUpdateEntry({
      ...entry,
      thirdGrade: isThirdDone ? null : 100,
    });
  };

  const handleExecuteDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsActionsOpen(false);
    setIsConfirmingDelete(false);
    onDeleteEntry(entry.id, entry.date);
  };

  const todayStr = formatLocalDate(new Date());
  const todayLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const isAlreadyToday = entry.date === todayStr;

  const handleDateChange = (newDate: string) => {
    if (!newDate) return;
    if (newDate === entry.date) {
      setDateError(null);
      setIsActionsOpen(false);
      return;
    }
    if (onMoveEntryDate) {
      const moved = onMoveEntryDate(entry, newDate);
      if (!moved) {
        setDateError(
          newDate === todayStr
            ? 'يوجد واجب مسجل بالفعل في تاريخ اليوم'
            : `يوجد واجب مسجل بالفعل في تاريخ ${newDate}`
        );
        return;
      }
      setDateError(null);
      setIsActionsOpen(false);
      return;
    }
    onUpdateEntry({ ...entry, date: newDate });
    setDateError(null);
    setIsActionsOpen(false);
  };

  // Find active surah rating for picker
  const activeText =
    pickerTarget === 'hifz'
      ? entry.hifzText
      : pickerTarget === 'murajaa'
      ? entry.murajaaText
      : pickerTarget === 'third'
      ? entry.thirdText || ''
      : entry.fourthText || '';
  const parsedTarget = parseQuranHomework(activeText);
  const targetSurahStatus =
    parsedTarget && studentSurahRatings
      ? studentSurahRatings[parsedTarget.surahNumber] || 'not_memorized'
      : 'not_memorized';

  const parsedHifz = parseHomeworkDisplay(entry.hifzText);
  const cleanMurajaa = entry.murajaaText ? entry.murajaaText.replace(/^(Review|ريفيو|حفظ)\s*:\s*/i, '') : '';
  const parsedMurajaa = parseHomeworkDisplay(cleanMurajaa);

  const cleanThird = entry.thirdText ? entry.thirdText.replace(/^(Third|مهمة|تسميع|حفظ|مراجعة)\s*:\s*/i, '') : '';
  const parsedThird = parseHomeworkDisplay(cleanThird || entry.thirdText || '');

  const cleanFourth = entry.fourthText ? entry.fourthText.replace(/^(Fourth|رابع|مهمة|تسميع|حفظ|مراجعة)\s*:\s*/i, '') : '';
  const parsedFourth = parseHomeworkDisplay(cleanFourth || entry.fourthText || '');

  const hifzSurah = getSurahFromHomework(entry.hifzText);
  const hifzSurahStatus =
    hifzSurah && studentSurahRatings && studentSurahRatings[hifzSurah.number]
      ? studentSurahRatings[hifzSurah.number]
      : 'strong';

  const murajaaSurah = getSurahFromHomework(cleanMurajaa || entry.murajaaText);
  const murajaaSurahStatus =
    murajaaSurah && studentSurahRatings && studentSurahRatings[murajaaSurah.number]
      ? studentSurahRatings[murajaaSurah.number]
      : 'medium';

  const thirdSurah = getSurahFromHomework(cleanThird || entry.thirdText || '');
  const thirdSurahStatus =
    thirdSurah && studentSurahRatings && studentSurahRatings[thirdSurah.number]
      ? studentSurahRatings[thirdSurah.number]
      : 'in_progress';

  const fourthSurah = getSurahFromHomework(cleanFourth || entry.fourthText || '');
  const fourthSurahStatus =
    fourthSurah && studentSurahRatings && studentSurahRatings[fourthSurah.number]
      ? studentSurahRatings[fourthSurah.number]
      : 'in_progress';

  return (
    <div
      id={`entry-row-${entry.id}`}
      className={`flex items-stretch gap-1.5 sm:gap-2 w-full group transition-all duration-300 rounded-2xl ${
        isHighlighted
          ? 'ring-2 ring-[#B8860B] ring-offset-2 ring-offset-[#FBF6E8] scale-[1.01] shadow-md'
          : ''
      }`}
    >
      {/* Left Card: Date Tile (Whole card is interactive in teacher mode; 3 dots removed) */}
      <div
        ref={actionsButtonRef}
        id={`date-card-${entry.id}`}
        onClick={isTeacherMode ? (e) => {
          e.stopPropagation();
          setIsActionsOpen((prev) => !prev);
        } : undefined}
        role={isTeacherMode ? 'button' : undefined}
        tabIndex={isTeacherMode ? 0 : undefined}
        aria-label={isTeacherMode ? `Manage Day ${weekday} ${dayOfMonth}` : undefined}
        aria-expanded={isTeacherMode ? isActionsOpen : undefined}
        onKeyDown={isTeacherMode ? (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsActionsOpen((prev) => !prev);
          }
        } : undefined}
        className={`relative w-13 sm:w-16 rounded-2xl flex flex-col items-center justify-center shrink-0 py-2 sm:py-2.5 px-0.5 text-center transition-all select-none ${
          isSingleMostRecentInView
            ? 'bg-[#156E67] shadow-xs'
            : 'bg-white'
        } ${
          isTeacherMode
            ? 'cursor-pointer hover:shadow-md hover:ring-2 hover:ring-[#0E5C56]/35 active:scale-95'
            : ''
        }`}
        title={isTeacherMode ? 'إدارة اليوم (تغيير التاريخ، عدد الواجبات، حذف اليوم)' : undefined}
      >
        {/* Weekday - high contrast */}
        <span
          className={`text-[13.5px] sm:text-[15px] font-sans font-extrabold uppercase tracking-tight leading-none ${
            isSingleMostRecentInView ? 'text-white' : 'text-[#1F2A3D]'
          }`}
        >
          {weekday}
        </span>

        {/* Day of Month - regular font weight */}
        <span
          className={`text-[24px] sm:text-[28px] md:text-[30px] font-sans font-normal leading-none my-0.5 tabular-nums ${
            isSingleMostRecentInView ? 'text-white' : 'text-[#0E5C56]'
          }`}
        >
          {dayOfMonth}
        </span>
      </div>

      {/* Day Actions Dropdown Portal (Interactive management menu) */}
      {isTeacherMode && isActionsOpen && actionsCoords && createPortal(
        <div
          ref={actionsDropdownRef}
          id={`day-actions-menu-${entry.id}`}
          role="dialog"
          aria-label="Manage Day"
          style={{
            position: 'fixed',
            top: `${actionsCoords.top}px`,
            left: `${actionsCoords.left}px`,
            width: '230px',
            zIndex: 99999,
          }}
          className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-2.5 font-sans select-none animate-in fade-in zoom-in-95 duration-100 text-left text-xs"
          onClick={(e) => e.stopPropagation()}
          dir="ltr"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-1.5 pb-2 border-b border-gray-100">
            <span className="font-bold text-[#0E5C56] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0E5C56]" />
              <span>{weekday}, {dayOfMonth}</span>
            </span>
            <span className="text-[10px] text-gray-400 font-mono">
              {entry.date}
            </span>
          </div>

          {/* 1. Change Date Option: Large "اليوم · Today" button + compact "Pick" button */}
          <div className="pt-2 pb-2 space-y-1.5">
            <div className="flex items-stretch gap-1.5">
              <button
                type="button"
                onClick={() => handleDateChange(todayStr)}
                className={`flex-1 min-w-0 min-h-[54px] px-2.5 py-2 rounded-2xl transition-all cursor-pointer active:scale-[0.98] flex flex-col items-center justify-center text-center shadow-xs ${
                  isAlreadyToday
                    ? 'bg-[#0B6A53]/85 text-white'
                    : 'bg-[#0B6A53] hover:bg-[#085442] text-white'
                }`}
                title={`نقل هذا اليوم إلى اليوم (${todayStr})`}
              >
                <span className="text-[13.5px] font-bold leading-tight whitespace-nowrap">
                  اليوم · Today
                </span>
                <span className="text-[11px] font-medium text-white/90 leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                  {todayLabel}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    dateInputRef.current?.showPicker?.();
                  } catch {
                    dateInputRef.current?.click();
                  }
                }}
                className="w-[58px] shrink-0 min-h-[54px] rounded-2xl bg-white border border-gray-200 hover:bg-slate-50 text-[#1F2A3D] transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center gap-0.5"
                title="اختر تاريخًا آخر"
              >
                <Calendar className="w-4 h-4 text-[#1F2A3D] shrink-0" />
                <span className="text-[10.5px] font-semibold leading-none">Pick</span>
              </button>
            </div>

            {dateError && (
              <div
                role="alert"
                dir="rtl"
                className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold text-center leading-snug"
              >
                {dateError}
              </div>
            )}

            <input
              ref={dateInputRef}
              type="date"
              value={entry.date}
              onChange={(e) => {
                handleDateChange(e.target.value);
              }}
              className="sr-only pointer-events-none"
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>

          {/* 2. Homework Tasks Count (1 - 2 - 3) */}
          <div className="py-2 border-t border-gray-100">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-bold text-gray-600 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0E5C56]" />
                <span>عدد الواجبات (Tasks):</span>
              </span>
              <span className="text-[10px] font-bold text-[#0E5C56] bg-[#0E5C56]/10 px-1.5 py-0.5 rounded-full tabular-nums">
                {activeCount} {activeCount === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            {/* Segmented Buttons 1 - 2 - 3 */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
              {[1, 2, 3].map((num) => {
                const isSelected = activeCount === num;
                return (
                  <button
                    key={`count-${num}`}
                    type="button"
                    onClick={() => handleSetHomeworkCount(num)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#0E5C56] text-white shadow-xs scale-102'
                        : 'text-[#1F2A3D] hover:bg-white/70 active:scale-95'
                    }`}
                    title={`${num} Homework Task${num > 1 ? 's' : ''}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Delete Day Button / Inline Confirmation (Reliable in sandboxed iframes) */}
          <div className="pt-2 border-t border-gray-100">
            {!isConfirmingDelete ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsConfirmingDelete(true);
                }}
                className="w-full min-h-[38px] flex items-center gap-2 px-2.5 py-2 rounded-xl font-bold text-red-600 hover:bg-red-50 cursor-pointer active:scale-95 transition-all text-left"
              >
                <Trash2 className="w-4 h-4 text-red-500 shrink-0" />
                <span>حذف اليوم (Delete Day)</span>
              </button>
            ) : (
              <div
                className="bg-red-50/90 border border-red-200 rounded-xl p-2.5 text-center animate-in fade-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-[11px] font-bold text-red-700 mb-2 leading-tight">
                  هل أنت متأكد من حذف هذا اليوم بالكامل؟
                </p>
                <div className="flex items-center gap-1.5 justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsConfirmingDelete(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 bg-white border border-gray-300 hover:bg-gray-50 active:scale-95 cursor-pointer transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteDelete}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 cursor-pointer transition-all shadow-xs flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>تأكيد الحذف</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Right Card: Day's homework portions (1 to 4 homework rows) with 3 fixed aligned columns */}
      <div
        id={`content-card-${entry.id}`}
        className={`flex-1 min-w-0 rounded-2xl sm:rounded-3xl py-1 pl-[12px] pr-2 sm:py-1.5 sm:pl-[12px] sm:pr-2.5 flex flex-col justify-center relative transition-all ${cardBorder} min-h-[68px] sm:min-h-[72px] overflow-hidden`}
      >
        {(() => {
          const rowGridClass =
            'flex items-center justify-start gap-[6px] w-full h-[38px] sm:h-[42px]';
          const contentColsClass =
            'flex items-center justify-start gap-[8px] h-full min-w-0 flex-1';
          const ayahPillClass =
            'w-[5.5em] flex-none h-[26px] sm:h-[28px] px-1 rounded-full bg-slate-100 text-[#1F2A3D] font-bold text-[13px] sm:text-sm md:text-[15px] tabular-nums leading-none tracking-tight shadow-2xs inline-flex items-center justify-center whitespace-nowrap';
          const badgeSlotClass =
            'ml-auto flex-none w-[66px] sm:w-[78px] md:w-[84px] flex items-center justify-end';
          const readingBadgeEl = (
            <span
              className="flex-none inline-flex items-center gap-0.5 sm:gap-1 px-1 sm:px-2 py-0.5 rounded-full bg-transparent border border-[#D8D6CF] text-[#5B6478] text-[9px] sm:text-[11px] font-medium leading-none whitespace-nowrap"
              dir="ltr"
            >
              <BookOpen className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#5B6478] shrink-0" />
              <span>Reading</span>
            </span>
          );

          const renderPortionContent = (
            parsed: ReturnType<typeof parseHomeworkDisplay>,
            rawText: string,
            surahObj: ReturnType<typeof getSurahFromHomework>,
            isThirdSlot: boolean,
            editableLabel?: string
          ) => {
            if (parsed) {
              const isFull = Boolean(parsed.isFullSurah || parsed.ayahRange === 'كاملة');
              return (
                <>
                  {!isTeacherMode && surahObj ? (
                    <KashidaSurahName
                      name={parsed.surahName}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedSurahInfo(surahObj);
                      }}
                      className="text-[#1F2A3D] hover:text-[#0E5C56] font-sans font-bold text-[15px] sm:text-base md:text-lg transition-colors cursor-pointer"
                      title="معلومات السورة في المصحف"
                    />
                  ) : (
                    <KashidaSurahName
                      name={parsed.surahName}
                      className="text-[#1F2A3D] font-sans font-bold text-[15px] sm:text-base md:text-lg group-hover/row:text-[#0E5C56] transition-colors"
                    />
                  )}
                  <span className={ayahPillClass} dir={isFull ? 'rtl' : 'ltr'}>
                    <span dir={isFull ? 'rtl' : 'ltr'}>{parsed.ayahRange}</span>
                  </span>
                  {isThirdSlot && readingBadgeEl}
                </>
              );
            }

            if (rawText) {
              return (
                <div className="flex items-center gap-[6px] min-w-0">
                  <span
                    className="text-[#1F2A3D] font-sans font-medium text-sm sm:text-base truncate min-w-0"
                    dir="auto"
                  >
                    {rawText.replace(/[()]/g, '').trim()}
                  </span>
                  {isThirdSlot && readingBadgeEl}
                </div>
              );
            }

            return (
              <div className="flex items-center gap-[6px] min-w-0">
                <span className="text-[#5B6478] italic font-normal text-xs sm:text-sm truncate group-hover/row:text-[#0E5C56]">
                  {isTeacherMode ? (editableLabel || 'Click to select Surah...') : 'No homework set'}
                </span>
                {isThirdSlot && isTeacherMode && readingBadgeEl}
              </div>
            );
          };

          const renderDivider = () => (
            <div
              className="w-full border-t border-dashed border-[#B8860B]/20 sm:border-[#B8860B]/25 shrink-0 pointer-events-none"
              aria-hidden="true"
            />
          );

          return (
            <>
              {/* Portion 1: Hifz Homework */}
              <div id={`hifz-row-${entry.id}`} className={rowGridClass}>
                {isTeacherMode ? (
                  <button
                    id={`hifz-input-${entry.id}`}
                    type="button"
                    onClick={() => setPickerTarget('hifz')}
                    className={`${contentColsClass} rounded-xl text-left transition-all hover:bg-[#0E5C56]/5 active:scale-[0.99] cursor-pointer group/row focus:outline-none`}
                    title="اضغط لتغيير السورة والآيات (Click to change Surah & Ayahs)"
                  >
                    {renderPortionContent(parsedHifz, entry.hifzText, hifzSurah, false)}
                  </button>
                ) : (
                  <div className={contentColsClass}>
                    {renderPortionContent(parsedHifz, entry.hifzText, hifzSurah, false)}
                  </div>
                )}
                <div className={badgeSlotClass}>
                  {entry.hifzGrade !== null && entry.hifzGrade !== undefined && (
                    <GradeBadge
                      grade={entry.hifzGrade}
                      editable={isTeacherMode}
                      onChange={handleHifzGradeChange}
                      idPrefix={`hifz-${entry.id}`}
                    />
                  )}
                </div>
              </div>

              {/* Portion 2: Murajaa Homework (Shown if activeCount >= 2) */}
              {activeCount >= 2 && (
                <>
                  {renderDivider()}
                  <div id={`murajaa-row-${entry.id}`} className={rowGridClass}>
                    {isTeacherMode ? (
                      <button
                        id={`murajaa-input-${entry.id}`}
                        type="button"
                        onClick={() => setPickerTarget('murajaa')}
                        className={`${contentColsClass} rounded-xl text-left transition-all hover:bg-[#0E5C56]/5 active:scale-[0.99] cursor-pointer group/row focus:outline-none`}
                        title="اضغط لتغيير السورة والآيات (Click to change Surah & Ayahs)"
                      >
                        {renderPortionContent(parsedMurajaa, cleanMurajaa, murajaaSurah, false)}
                      </button>
                    ) : (
                      <div className={contentColsClass}>
                        {renderPortionContent(parsedMurajaa, cleanMurajaa, murajaaSurah, false)}
                      </div>
                    )}
                    <div className={badgeSlotClass}>
                      {entry.murajaaGrade !== null && entry.murajaaGrade !== undefined && (
                        <GradeBadge
                          grade={entry.murajaaGrade}
                          editable={isTeacherMode}
                          onChange={handleMurajaaGradeChange}
                          idPrefix={`murajaa-${entry.id}`}
                        />
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Portion 3: Third Homework Item - "Reading" (Shown if activeCount >= 3) */}
              {activeCount >= 3 && (
                <>
                  {renderDivider()}
                  <div id={`third-row-${entry.id}`} className={rowGridClass}>
                    {isTeacherMode ? (
                      <button
                        id={`third-input-${entry.id}`}
                        type="button"
                        onClick={() => setPickerTarget('third')}
                        className={`${contentColsClass} rounded-xl text-left transition-all hover:bg-[#0E5C56]/5 active:scale-[0.99] cursor-pointer group/row focus:outline-none`}
                        title="اضغط لتغيير السورة والآيات (Click to change Surah & Ayahs)"
                      >
                        {renderPortionContent(parsedThird, cleanThird, thirdSurah, true)}
                      </button>
                    ) : (
                      <div className={contentColsClass}>
                        {renderPortionContent(parsedThird, cleanThird, thirdSurah, true)}
                      </div>
                    )}
                    <div className={badgeSlotClass}>
                      <button
                        type="button"
                        onClick={isTeacherMode ? handleToggleThirdDone : undefined}
                        disabled={!isTeacherMode}
                        className={`w-[66px] sm:w-[78px] md:w-[84px] h-[26px] sm:h-[30px] md:h-[34px] px-1 rounded-full text-[11.5px] sm:text-[13px] font-bold font-sans transition-all inline-flex items-center justify-center whitespace-nowrap ${
                          isThirdDone
                            ? 'bg-[#E5E7EB] text-[#374151] shadow-2xs'
                            : 'border border-dashed border-gray-300 text-gray-400'
                        } ${isTeacherMode ? 'cursor-pointer hover:opacity-85 active:scale-95' : 'cursor-default'}`}
                        title={
                          isTeacherMode
                            ? isThirdDone
                              ? 'اضغط لتغيير الحالة إلى (—)'
                              : 'اضغط للتعليم كمنجز (Done)'
                            : isThirdDone
                            ? 'تمت القراءة (Done)'
                            : 'لم تكتمل القراءة بعد (—)'
                        }
                      >
                        {isThirdDone ? 'Done' : '—'}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Portion 4: Fourth Homework Item (Shown if activeCount >= 4) */}
              {activeCount >= 4 && (
                <>
                  {renderDivider()}
                  <div id={`fourth-row-${entry.id}`} className={rowGridClass}>
                    {isTeacherMode ? (
                      <button
                        id={`fourth-input-${entry.id}`}
                        type="button"
                        onClick={() => setPickerTarget('fourth')}
                        className={`${contentColsClass} rounded-xl text-left transition-all hover:bg-[#0E5C56]/5 active:scale-[0.99] cursor-pointer group/row focus:outline-none`}
                        title="اضغط لتغيير السورة والآيات (Click to change Surah & Ayahs)"
                      >
                        {renderPortionContent(parsedFourth, cleanFourth, undefined, false)}
                      </button>
                    ) : (
                      <div className={contentColsClass}>
                        {renderPortionContent(parsedFourth, cleanFourth, undefined, false)}
                      </div>
                    )}
                    <div className={badgeSlotClass}>
                      {entry.fourthGrade !== null && entry.fourthGrade !== undefined && (
                        <GradeBadge
                          grade={entry.fourthGrade ?? null}
                          editable={isTeacherMode}
                          onChange={handleFourthGradeChange}
                          idPrefix={`fourth-${entry.id}`}
                        />
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          );
        })()}
      </div>

      {/* Centered Modal Editor Dialog when a homework portion is selected */}
      {pickerTarget && (
        <InlineHomeworkEditor
          taskTitle={
            pickerTarget === 'hifz'
              ? 'Hifz'
              : pickerTarget === 'murajaa'
              ? 'Review'
              : pickerTarget === 'third'
              ? 'just Reading'
              : '4th Task'
          }
          currentTaskType={pickerTarget === 'third' ? 'third' : pickerTarget === 'murajaa' ? 'murajaa' : 'hifz'}
          onSelectTaskType={(newType) => {
            if (newType === 'third') {
              handleSetHomeworkCount(Math.max(activeCount, 3));
            }
            setPickerTarget(newType);
          }}
          initialText={
            pickerTarget === 'hifz'
              ? entry.hifzText
              : pickerTarget === 'murajaa'
              ? cleanMurajaa || entry.murajaaText || ''
              : pickerTarget === 'third'
              ? cleanThird || entry.thirdText || ''
              : cleanFourth || entry.fourthText || ''
          }
          grade={
            pickerTarget === 'hifz'
              ? entry.hifzGrade
              : pickerTarget === 'murajaa'
              ? entry.murajaaGrade
              : pickerTarget === 'third'
              ? entry.thirdGrade
              : entry.fourthGrade
          }
          onUpdateGrade={
            pickerTarget === 'hifz'
              ? handleHifzGradeChange
              : pickerTarget === 'murajaa'
              ? handleMurajaaGradeChange
              : pickerTarget === 'third'
              ? handleThirdGradeChange
              : handleFourthGradeChange
          }
          onSave={handlePickerSelect}
          onClose={() => setPickerTarget(null)}
          studentSurahRatings={pickerTarget === 'third' ? undefined : studentSurahRatings}
          onUpdateSurahStatus={pickerTarget === 'third' ? undefined : onUpdateSurahStatus}
          isTeacherMode={isTeacherMode}
        />
      )}

      {/* On Time Slot */}
      {showOnTime && (
        <OnTimeBadge
          value={entry.onTimeScore}
          editable={isTeacherMode}
          onChange={(newScore) => onUpdateEntry({ ...entry, onTimeScore: newScore })}
          idPrefix={`ontime-${entry.id}`}
        />
      )}

      {/* Session Focus Rate Badge (Future Feature) */}
      {showFocusScore && (
        <div
          className="shrink-0 h-10 px-3 rounded-xl border border-[#0E5C56]/30 bg-[#0E5C56]/10 text-[#0E5C56] text-xs font-bold flex items-center gap-1.5 shadow-2xs select-none"
          title="نسبة التركيز في الحصة (Session Focus Rate)"
        >
          <span className="text-sm">🎯</span>
          <span>{entry.focusScore ?? focusScore ?? 95}%</span>
          <span className="text-[10px] text-[#0E5C56]/80 font-normal">تركيز</span>
        </div>
      )}

      {/* Student View Surah Information Popover (Item 7) */}
      {selectedSurahInfo && createPortal(
        <div
          id="student-surah-info-portal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-2xs animate-in fade-in duration-150 select-none"
          onClick={() => setSelectedSurahInfo(null)}
          dir="rtl"
        >
          <div
            id="student-surah-info-card"
            className="w-full max-w-[320px] bg-[#FAF6EE] text-[#1F2A3D] rounded-2xl p-4 shadow-2xl border border-[#B8860B]/40 space-y-3 font-sans animate-in zoom-in-95 duration-150 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between border-b border-[#B8860B]/20 pb-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0E5C56]" />
                <h3 className="font-bold text-base text-[#0E5C56]">
                  سورة {selectedSurahInfo.arabicName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSurahInfo(null)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-black/5 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Verified Details */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#B8860B]/20 shadow-2xs">
                <span className="text-[#5B6478] font-semibold">رقم السورة في المصحف:</span>
                <span className="font-bold text-[#1F2A3D] text-sm font-sans tabular-nums">
                  {toArabicIndicDigits(selectedSurahInfo.number)} / {selectedSurahInfo.number}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#B8860B]/20 shadow-2xs">
                <span className="text-[#5B6478] font-semibold">بداية السورة في المصحف:</span>
                <span className="font-bold text-[#0E5C56] text-sm font-sans tabular-nums">
                  صفحة {toArabicIndicDigits(selectedSurahInfo.startPage)}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#B8860B]/20 shadow-2xs">
                <span className="text-[#5B6478] font-semibold">الجزء:</span>
                <span className="font-bold text-[#8C6700] text-sm font-sans tabular-nums">
                  الجزء {toArabicIndicDigits(selectedSurahInfo.juz)}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#B8860B]/20 shadow-2xs">
                <span className="text-[#5B6478] font-semibold">عدد الآيات:</span>
                <span className="font-bold text-[#1F2A3D] text-sm font-sans tabular-nums">
                  {toArabicIndicDigits(selectedSurahInfo.ayahCount)} آية
                </span>
              </div>
            </div>

            {/* Action Button: Open in Mushaf / Reading */}
            {onOpenSurahInMushaf && (
              <button
                type="button"
                onClick={() => {
                  onOpenSurahInMushaf(selectedSurahInfo.number);
                  setSelectedSurahInfo(null);
                }}
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-[#0E5C56] hover:bg-[#0A4540] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-2xs active:scale-95 transition-all"
              >
                <BookOpen className="w-4 h-4 text-white" />
                <span>فتح في المصحف (قراءة)</span>
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
});
