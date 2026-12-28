import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  FileText,
  ChevronDown,
  Check,
  Clock,
  Sparkles,
  RotateCw,
  Share2,
  ArrowLeft,
  CheckCircle2,
  Calendar,
  BookOpen,
  Copy,
} from 'lucide-react';
import { toBlob } from 'html-to-image';
import { Student, Entry } from '../types';
import { formatLocalDate, parseLocalDate } from '../utils/dateUtils';

interface CopyResult {
  copiedCount: number;
  requestedCount: number;
  availableCount: number;
}

interface ParentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  initialStudent: Student | null;
  canEditStudent?: (studentId: string) => boolean;
  onCopyLastNDays?: (studentId: string, n: number) => CopyResult;
}

type PeriodChip = '7' | '14' | '30' | 'custom';

export const ParentReportModal: React.FC<ParentReportModalProps> = ({
  isOpen,
  onClose,
  students,
  initialStudent,
  canEditStudent,
  onCopyLastNDays,
}) => {
  // Navigation step: 'options' | 'copy' | 'result'
  const [step, setStep] = useState<'options' | 'copy' | 'result'>('options');

  // Copy last days state
  const [copyDaysInput, setCopyDaysInput] = useState<string>('3');
  const [copyMessage, setCopyMessage] = useState<{ text: string; tone: 'info' | 'warning' } | null>(null);
  const [hasCopiedPartial, setHasCopiedPartial] = useState<boolean>(false);
  const copyCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Selected student
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudent?.id || students[0]?.id || ''
  );

  // Period settings
  const [periodChip, setPeriodChip] = useState<PeriodChip>('14');

  // Today formatted as YYYY-MM-DD
  const todayStr = useMemo(() => formatLocalDate(new Date()), []);

  // Compute start date based on chip
  const computeStartDate = (days: number): string => {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1));
    return formatLocalDate(d);
  };

  const [customStart, setCustomStart] = useState<string>(() => computeStartDate(14));
  const [customEnd, setCustomEnd] = useState<string>(todayStr);

  // Dropdown states for custom From and To
  const [isFromOpen, setIsFromOpen] = useState(false);
  const [isToOpen, setIsToOpen] = useState(false);
  const [isStudentDropdownOpen, setIsStudentDropdownOpen] = useState(false);

  // Teacher's Note
  const [addNote, setAddNote] = useState<boolean>(false);
  const [noteText, setNoteText] = useState<string>('');

  // Saving / sharing state
  const [isSaving, setIsSaving] = useState(false);
  const [showSavedToast, setShowSavedToast] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const fromListRef = useRef<HTMLDivElement>(null);
  const toListRef = useRef<HTMLDivElement>(null);

  // Cleanup copy auto-close timer
  useEffect(() => {
    return () => {
      if (copyCloseTimerRef.current) {
        clearTimeout(copyCloseTimerRef.current);
        copyCloseTimerRef.current = null;
      }
    };
  }, []);

  // Reset when opened
  useEffect(() => {
    if (isOpen) {
      if (copyCloseTimerRef.current) {
        clearTimeout(copyCloseTimerRef.current);
        copyCloseTimerRef.current = null;
      }
      setStep('options');
      if (initialStudent) {
        setSelectedStudentId(initialStudent.id);
      }
      setPeriodChip('14');
      setCustomStart(computeStartDate(14));
      setCustomEnd(todayStr);
      setAddNote(false);
      setNoteText('');
      setIsFromOpen(false);
      setIsToOpen(false);
      setIsStudentDropdownOpen(false);
      setCopyDaysInput('3');
      setCopyMessage(null);
      setHasCopiedPartial(false);
    }
  }, [isOpen, initialStudent, todayStr]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 'result' || step === 'copy') {
          setStep('options');
          setCopyMessage(null);
          setHasCopiedPartial(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, step, onClose]);

  // Selected student object
  const selectedStudent = useMemo(() => {
    return students.find((s) => s.id === selectedStudentId) || students[0] || null;
  }, [students, selectedStudentId]);

  const canEditSelectedStudent = useMemo(() => {
    if (!selectedStudent || !canEditStudent || !onCopyLastNDays) return false;
    return canEditStudent(selectedStudent.id);
  }, [selectedStudent, canEditStudent, onCopyLastNDays]);

  const parsedCopyDays = useMemo(() => {
    const num = parseInt(copyDaysInput, 10);
    if (isNaN(num)) return null;
    return Math.floor(num);
  }, [copyDaysInput]);

  const isCopyDaysValid = parsedCopyDays !== null && parsedCopyDays >= 1 && parsedCopyDays <= 14;

  const handleConfirmCopy = () => {
    if (!selectedStudent || !onCopyLastNDays || !isCopyDaysValid || parsedCopyDays === null) return;
    const result = onCopyLastNDays(selectedStudent.id, parsedCopyDays);
    if (result.copiedCount === 0) {
      setCopyMessage({
        text: `No entries available to copy for ${selectedStudent.name}.`,
        tone: 'warning',
      });
      return;
    }
    if (result.copiedCount < result.requestedCount) {
      setHasCopiedPartial(true);
      setCopyMessage({
        text: `Copied ${result.copiedCount} ${result.copiedCount === 1 ? 'day' : 'days'} (only ${result.availableCount} available)`,
        tone: 'info',
      });
      if (copyCloseTimerRef.current) clearTimeout(copyCloseTimerRef.current);
      copyCloseTimerRef.current = setTimeout(() => {
        onClose();
      }, 2200);
      return;
    }
    onClose();
  };

  // Effective start and end dates
  const effectiveStart = useMemo(() => {
    if (periodChip === '7') return computeStartDate(7);
    if (periodChip === '14') return computeStartDate(14);
    if (periodChip === '30') return computeStartDate(30);
    return customStart;
  }, [periodChip, customStart]);

  const effectiveEnd = useMemo(() => {
    if (periodChip === 'custom') return customEnd;
    return todayStr;
  }, [periodChip, customEnd, todayStr]);

  // Calculate total days inclusive
  const totalPeriodDays = useMemo(() => {
    const s = parseLocalDate(effectiveStart);
    const e = parseLocalDate(effectiveEnd);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diff);
  }, [effectiveStart, effectiveEnd]);

  // Available past dates list (last 90 days)
  const availableDates = useMemo(() => {
    const dates: string[] = [];
    const now = new Date();
    for (let i = 0; i <= 90; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dates.push(formatLocalDate(d));
    }
    return dates;
  }, []);

  // Filter entries in range (days WITH homework)
  const periodEntries = useMemo(() => {
    if (!selectedStudent?.entries) return [];
    return selectedStudent.entries
      .filter((e) => e.date >= effectiveStart && e.date <= effectiveEnd)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [selectedStudent?.entries, effectiveStart, effectiveEnd]);

  const daysWithHomeworkCount = periodEntries.length;

  // Metric 1: ON TIME average
  const onTimeData = useMemo(() => {
    const scores = periodEntries
      .map((e) => e.onTimeScore)
      .filter((s): s is number => typeof s === 'number');

    if (scores.length === 0) {
      return { val: null, count: 0, text: '–', subtext: 'no grades yet', level: 'None' };
    }
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    let level = 'Needs work';
    if (avg >= 90) level = 'Excellent';
    else if (avg >= 70) level = 'Good';
    else if (avg >= 50) level = 'Fair';

    return {
      val: avg,
      count: scores.length,
      text: `${avg}%`,
      subtext: `average of ${scores.length} days`,
      level,
    };
  }, [periodEntries]);

  // Metric 2: NEW MEMORIZATION average (hifzGrade)
  const newMemoData = useMemo(() => {
    const grades = periodEntries
      .map((e) => e.hifzGrade)
      .filter((g): g is number => typeof g === 'number');

    if (grades.length === 0) {
      return { val: null, count: 0, text: '–', subtext: 'no grades yet', level: 'None' };
    }
    const avg = Math.round(grades.reduce((a, b) => a + b, 0) / grades.length);
    let level = 'Needs work';
    if (avg >= 90) level = 'Excellent';
    else if (avg >= 70) level = 'Good';
    else if (avg >= 50) level = 'Fair';

    return {
      val: avg,
      count: grades.length,
      text: `${avg} / 100`,
      subtext: `${grades.length} graded`,
      level,
    };
  }, [periodEntries]);

  // Metric 3: REVIEW average (murajaaGrade)
  const reviewData = useMemo(() => {
    const grades = periodEntries
      .map((e) => e.murajaaGrade)
      .filter((g): g is number => typeof g === 'number');

    if (grades.length === 0) {
      return { val: null, count: 0, text: '–', subtext: 'no grades yet', level: 'None' };
    }
    const avg = Math.round(grades.reduce((a, b) => a + b, 0) / grades.length);
    let level = 'Needs work';
    if (avg >= 90) level = 'Excellent';
    else if (avg >= 70) level = 'Good';
    else if (avg >= 50) level = 'Fair';

    return {
      val: avg,
      count: grades.length,
      text: `${avg} / 100`,
      subtext: `${grades.length} graded`,
      level,
    };
  }, [periodEntries]);

  // Metric 4: Video Quizzes (when present)
  const videoQuizData = useMemo(() => {
    if (!selectedStudentId) return null;
    try {
      const saved = localStorage.getItem('sanad_video_lessons_v1');
      if (!saved) return null;
      const videos = JSON.parse(saved);
      if (!Array.isArray(videos)) return null;

      const scores: number[] = [];
      videos.forEach((v: any) => {
        if (v.sharedStudentIds && !v.sharedStudentIds.includes(selectedStudentId)) {
          return;
        }
        const score = v.quizScores?.[selectedStudentId] ?? (v.quizScore ?? null);
        if (typeof score === 'number' && !isNaN(score)) {
          scores.push(score);
        }
      });

      if (scores.length === 0) return null;

      const sum = scores.reduce((a, b) => a + b, 0);
      const avg = Math.round((sum / scores.length) * 10) / 10;
      let level = 'Needs work';
      if (avg >= 8.5) level = 'Excellent';
      else if (avg >= 7) level = 'Good';
      else if (avg >= 5) level = 'Fair';

      return {
        avg,
        count: scores.length,
        text: `${avg} / 10`,
        subtext: `${scores.length} ${scores.length === 1 ? 'quiz' : 'quizzes'}`,
        level,
      };
    } catch {
      return null;
    }
  }, [selectedStudentId]);

  // Auto-scroll dropdown list to selected value
  useEffect(() => {
    if (isFromOpen && fromListRef.current) {
      const activeEl = fromListRef.current.querySelector('[data-selected="true"]');
      if (activeEl) {
        (activeEl as HTMLElement).scrollIntoView({ block: 'start' });
      }
    }
  }, [isFromOpen]);

  useEffect(() => {
    if (isToOpen && toListRef.current) {
      const activeEl = toListRef.current.querySelector('[data-selected="true"]');
      if (activeEl) {
        (activeEl as HTMLElement).scrollIntoView({ block: 'start' });
      }
    }
  }, [isToOpen]);

  // Format header range e.g. "25 Sep - 9 Oct 2026 · 15 days"
  const formattedHeaderRange = useMemo(() => {
    const s = parseLocalDate(effectiveStart);
    const e = parseLocalDate(effectiveEnd);
    const sDay = s.getDate();
    const eDay = e.getDate();
    const sMonth = s.toLocaleDateString('en-GB', { month: 'short' });
    const eMonth = e.toLocaleDateString('en-GB', { month: 'short' });
    const sYear = s.getFullYear();
    const eYear = e.getFullYear();

    let rangeStr = '';
    if (sYear === eYear) {
      if (sMonth === eMonth) {
        rangeStr = `${sDay} - ${eDay} ${eMonth} ${eYear}`;
      } else {
        rangeStr = `${sDay} ${sMonth} - ${eDay} ${eMonth} ${eYear}`;
      }
    } else {
      rangeStr = `${sDay} ${sMonth} ${sYear} - ${eDay} ${eMonth} ${eYear}`;
    }

    return `${rangeStr} · ${totalPeriodDays} days`;
  }, [effectiveStart, effectiveEnd, totalPeriodDays]);

  // Save / Share Image action
  const handleSaveShareImage = async () => {
    if (!cardRef.current || !selectedStudent) return;
    try {
      setIsSaving(true);
      await document.fonts.ready;

      const blob = await toBlob(cardRef.current, {
        pixelRatio: 2.5,
        backgroundColor: '#F5EFE0',
        cacheBust: true,
      });

      if (!blob) throw new Error('Failed to generate image');

      const fileName = `${selectedStudent.name.toLowerCase().replace(/\s+/g, '-')}-progress-report.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      // Native share if supported
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${selectedStudent.name} Progress Report`,
          });
          setShowSavedToast(true);
          setTimeout(() => setShowSavedToast(false), 2500);
          return;
        } catch (shareErr: any) {
          if (shareErr.name === 'AbortError') {
            return;
          }
        }
      }

      // Download fallback
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setShowSavedToast(true);
      setTimeout(() => setShowSavedToast(false), 2500);
    } catch (err) {
      console.error('Error generating report image:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Helper for grade dot color
  const getDotStyle = (grade: number | null | undefined) => {
    if (typeof grade !== 'number') {
      return {
        bg: 'transparent',
        border: '2px solid #B4B2A9',
        isHollow: true,
      };
    }
    if (grade >= 70) return { bg: '#1D9E75', border: 'none', isHollow: false };
    if (grade >= 50) return { bg: '#EF9F27', border: 'none', isHollow: false };
    return { bg: '#E24B4A', border: 'none', isHollow: false };
  };

  // Level Pill style
  const getLevelPillStyle = (level: string) => {
    if (level === 'Excellent' || level === 'Good') {
      return 'bg-[#EAF6EE] text-[#1D9E75]';
    }
    if (level === 'Fair') {
      return 'bg-[#FEF5E7] text-[#EF9F27]';
    }
    if (level === 'Needs work') {
      return 'bg-[#FDECEB] text-[#E24B4A]';
    }
    return 'bg-gray-100 text-gray-400';
  };

  // Progress Bar color
  const getProgressBarColor = (val: number | null) => {
    if (val === null) return '#E5E7EB';
    if (val >= 70) return '#1D9E75';
    if (val >= 50) return '#EF9F27';
    return '#E24B4A';
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Toast Notification */}
      {showSavedToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-60 px-4 py-2 bg-[#1F5A4E] text-white text-xs font-bold rounded-full shadow-lg flex items-center gap-1.5 pointer-events-none">
          <CheckCircle2 className="w-4 h-4 text-[#9FE1CB]" />
          <span>Saved</span>
        </div>
      )}

      {/* =========================================================================
          VIEW 1: OPTIONS POPUP
         ========================================================================= */}
      {step === 'options' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div
            ref={modalRef}
            className="w-full max-w-[360px] rounded-[20px] bg-[#F8F5EC] p-5 shadow-xl text-[#1F2A3D] space-y-4 focus:outline-none"
            style={{ transform: 'none' }}
          >
            {/* Header: report icon + "Parent report" + X */}
            <div className="flex items-center justify-between border-b border-[#E4DCC8] pb-3">
              <div className="flex items-center gap-2 font-bold text-base text-[#1F5A4E]">
                <FileText className="w-5 h-5 text-[#1F5A4E]" />
                <span id="report-modal-title">Parent report</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-black/5 cursor-pointer transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Student Dropdown (Custom, not native) */}
            <div className="space-y-1.5 relative">
              <label className="text-xs font-bold text-[#5B6478]">Student</label>
              <button
                type="button"
                onClick={() => setIsStudentDropdownOpen(!isStudentDropdownOpen)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#E4DCC8] hover:border-[#1F5A4E]/50 cursor-pointer transition-colors text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 overflow-hidden"
                    style={{ backgroundColor: selectedStudent?.color || '#0E5C56' }}
                  >
                    {selectedStudent?.photoUrl ? (
                      <img
                        src={selectedStudent.photoUrl}
                        alt={selectedStudent.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      selectedStudent?.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <span className="font-bold text-sm text-[#1F2A3D] truncate">
                    {selectedStudent?.name}
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
              </button>

              {/* Student Options List */}
              {isStudentDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 z-30 max-h-52 overflow-y-auto rounded-xl bg-white border border-[#E4DCC8] shadow-lg py-1">
                  {students.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(st.id);
                        setIsStudentDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#F8F5EC] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 overflow-hidden"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.photoUrl ? (
                            <img src={st.photoUrl} alt={st.name} className="w-full h-full object-cover" />
                          ) : (
                            st.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className="text-xs font-bold text-[#1F2A3D] truncate">{st.name}</span>
                      </div>
                      {st.id === selectedStudentId && (
                        <Check className="w-4 h-4 text-[#1F5A4E] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Period Section */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#5B6478]">Period</label>
              {/* Chips: 7 days, 14 days, 30 days, Custom */}
              <div className="grid grid-cols-4 gap-1.5">
                {(['7', '14', '30', 'custom'] as PeriodChip[]).map((chip) => {
                  const isSelected = periodChip === chip;
                  const label = chip === 'custom' ? 'Custom' : `${chip} days`;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setPeriodChip(chip);
                        if (chip !== 'custom') {
                          setIsFromOpen(false);
                          setIsToOpen(false);
                        }
                      }}
                      className={`py-2 px-1 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-[#1F5A4E] text-white shadow-xs'
                          : 'bg-white border border-[#E4DCC8] text-[#5B6478] hover:text-[#1F2A3D]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Dropdowns From -> To */}
              {periodChip === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1 relative">
                  {/* From Dropdown */}
                  <div className="relative">
                    <label className="text-[10px] font-semibold text-[#5B6478] mb-0.5 block">From</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFromOpen(!isFromOpen);
                        setIsToOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-white border border-[#E4DCC8] text-xs font-bold text-[#1F2A3D] cursor-pointer"
                    >
                      <span className="truncate">{customStart}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    </button>

                    {isFromOpen && (
                      <div
                        ref={fromListRef}
                        className="absolute top-full left-0 right-0 mt-1 z-30 max-h-44 overflow-y-auto rounded-xl bg-white border border-[#E4DCC8] shadow-lg py-1 text-xs"
                      >
                        {availableDates.map((d) => (
                          <button
                            key={`from-${d}`}
                            type="button"
                            data-selected={d === customStart}
                            onClick={() => {
                              setCustomStart(d);
                              setIsFromOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 hover:bg-[#F8F5EC] cursor-pointer ${
                              d === customStart ? 'font-bold text-[#1F5A4E] bg-[#EAF6EE]' : 'text-[#1F2A3D]'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* To Dropdown */}
                  <div className="relative">
                    <label className="text-[10px] font-semibold text-[#5B6478] mb-0.5 block">To</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsToOpen(!isToOpen);
                        setIsFromOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-white border border-[#E4DCC8] text-xs font-bold text-[#1F2A3D] cursor-pointer"
                    >
                      <span className="truncate">{customEnd}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    </button>

                    {isToOpen && (
                      <div
                        ref={toListRef}
                        className="absolute top-full left-0 right-0 mt-1 z-30 max-h-44 overflow-y-auto rounded-xl bg-white border border-[#E4DCC8] shadow-lg py-1 text-xs"
                      >
                        {availableDates.map((d) => (
                          <button
                            key={`to-${d}`}
                            type="button"
                            data-selected={d === customEnd}
                            onClick={() => {
                              setCustomEnd(d);
                              setIsToOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 hover:bg-[#F8F5EC] cursor-pointer ${
                              d === customEnd ? 'font-bold text-[#1F5A4E] bg-[#EAF6EE]' : 'text-[#1F2A3D]'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Subtitle: "<N> days · <M> with homework" */}
              <div className="text-[11px] text-[#5B6478] font-medium pt-0.5">
                {totalPeriodDays} days · {daysWithHomeworkCount} with homework
              </div>
            </div>

            {/* Add note for the parent toggle */}
            <div className="space-y-2 pt-1 border-t border-[#E4DCC8]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F2A3D]">Add a note for the parent</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={addNote}
                  onClick={() => setAddNote(!addNote)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    addNote ? 'bg-[#1F5A4E]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                      addNote ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {addNote && (
                <textarea
                  rows={3}
                  dir="auto"
                  placeholder="Write a short encouraging note or advice (Arabic or English)..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-white border border-[#E4DCC8] focus:border-[#1F5A4E] focus:outline-none resize-none leading-relaxed"
                />
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2">
              {/* Create report button (50px height) */}
              <button
                type="button"
                onClick={() => {
                  setStep('result');
                }}
                className="w-full h-[50px] rounded-xl bg-[#1F5A4E] hover:bg-[#16433a] text-white font-bold text-sm shadow-sm transition-all cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span>Create report</span>
              </button>

              {/* Secondary Copy last days button (Editors only) */}
              {canEditSelectedStudent && (
                <button
                  id="report-modal-copy-last-days-btn"
                  type="button"
                  onClick={() => {
                    setCopyDaysInput('3');
                    setCopyMessage(null);
                    setHasCopiedPartial(false);
                    setIsStudentDropdownOpen(false);
                    setIsFromOpen(false);
                    setIsToOpen(false);
                    setStep('copy');
                  }}
                  className="w-full h-[46px] rounded-xl border border-[#1F5A4E]/35 bg-white hover:bg-[#EAF6EE]/60 text-[#1F5A4E] font-bold text-sm transition-all cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4 text-[#1F5A4E]" />
                  <span>Copy last days</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 1B: COPY LAST DAYS STEP (EDITORS ONLY)
         ========================================================================= */}
      {step === 'copy' && selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="copy-days-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div
            className="w-full max-w-[360px] rounded-[20px] bg-[#F8F5EC] p-5 shadow-xl text-[#1F2A3D] space-y-4 focus:outline-none"
            style={{ transform: 'none' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E4DCC8] pb-3">
              <div className="flex items-center gap-2 font-bold text-base text-[#1F5A4E]">
                <Copy className="w-5 h-5 text-[#1F5A4E]" />
                <span id="copy-days-modal-title">Copy last days</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-black/5 cursor-pointer transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Target student summary */}
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-[#E4DCC8]">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 overflow-hidden"
                style={{ backgroundColor: selectedStudent.color || '#0E5C56' }}
              >
                {selectedStudent.photoUrl ? (
                  <img
                    src={selectedStudent.photoUrl}
                    alt={selectedStudent.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  selectedStudent.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1F2A3D] truncate">{selectedStudent.name}</p>
                <p className="text-[11px] text-[#5B6478]">
                  {(selectedStudent.entries || []).length}{' '}
                  {(selectedStudent.entries || []).length === 1 ? 'entry' : 'entries'} available
                </p>
              </div>
            </div>

            {/* Question + Quick Choices + Custom Input */}
            <div className="space-y-2.5">
              <label
                htmlFor="copy-last-days-input"
                className="text-sm font-bold text-[#1F2A3D] block"
              >
                How many days to copy?
              </label>

              {/* Quick choices: 1, 2, 3, 5, 7 */}
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 5, 7].map((num) => {
                  const isSelected = parsedCopyDays === num;
                  return (
                    <button
                      key={`copy-quick-${num}`}
                      type="button"
                      disabled={hasCopiedPartial}
                      onClick={() => {
                        setCopyDaysInput(String(num));
                        setCopyMessage(null);
                      }}
                      className={`h-10 rounded-xl text-sm font-bold transition-all cursor-pointer disabled:opacity-50 ${
                        isSelected
                          ? 'bg-[#1F5A4E] text-white shadow-xs'
                          : 'bg-white border border-[#E4DCC8] text-[#1F2A3D] hover:border-[#1F5A4E]/50'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              {/* Custom number input (1 to 14) */}
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-xs font-semibold text-[#5B6478] shrink-0">Custom (1–14):</span>
                <input
                  id="copy-last-days-input"
                  type="number"
                  min={1}
                  max={14}
                  step={1}
                  disabled={hasCopiedPartial}
                  value={copyDaysInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      setCopyDaysInput('');
                    } else {
                      const val = parseInt(raw, 10);
                      if (!isNaN(val)) {
                        setCopyDaysInput(String(Math.min(14, Math.max(0, val))));
                      }
                    }
                    setCopyMessage(null);
                  }}
                  placeholder="1–14"
                  className="w-24 h-10 px-3 rounded-xl bg-white border border-[#E4DCC8] focus:border-[#1F5A4E] focus:outline-none text-sm font-bold text-[#1F2A3D] text-center tabular-nums disabled:opacity-50"
                />
              </div>
              {copyDaysInput !== '' && !isCopyDaysValid && (
                <p className="text-[11px] font-semibold text-[#B45309]">
                  Please enter a number between 1 and 14.
                </p>
              )}
            </div>

            {/* Inline status message (e.g. fewer entries than N) */}
            {copyMessage && (
              <div
                role="status"
                aria-live="polite"
                className={`px-3 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                  copyMessage.tone === 'warning'
                    ? 'bg-[#FAEEDA] border-[#EF9F27]/40 text-[#633806]'
                    : 'bg-[#E1F5EE] border-[#1D9E75]/35 text-[#085041]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{copyMessage.text}</span>
              </div>
            )}

            {/* Cancel & Copy Buttons */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (copyCloseTimerRef.current) {
                    clearTimeout(copyCloseTimerRef.current);
                    copyCloseTimerRef.current = null;
                  }
                  if (hasCopiedPartial) {
                    onClose();
                  } else {
                    setCopyMessage(null);
                    setStep('options');
                  }
                }}
                className="flex-1 h-[46px] rounded-xl border border-[#1F5A4E]/30 bg-white hover:bg-gray-50 text-[#1F5A4E] font-bold text-sm transition-all cursor-pointer active:scale-[0.98]"
              >
                {hasCopiedPartial ? 'Done' : 'Cancel'}
              </button>

              <button
                type="button"
                disabled={!isCopyDaysValid || hasCopiedPartial}
                onClick={handleConfirmCopy}
                className="flex-1 h-[46px] rounded-xl bg-[#1F5A4E] hover:bg-[#16433a] text-white font-bold text-sm shadow-sm transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: RESULT PAGE (SCREENSHOT-READY FULLSCREEN)
         ========================================================================= */}
      {step === 'result' && selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#F5EFE0] flex flex-col items-center justify-start overflow-y-auto p-4 sm:p-6"
        >
          {/* Top Dismiss Bar (Outside the card) */}
          <div className="w-full max-w-[360px] flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setStep('options')}
              className="flex items-center gap-1.5 text-xs font-bold text-[#1F5A4E] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Edit options</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full flex items-center justify-center text-gray-500 hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* THE REPORT CARD (Only this element is rendered to image) */}
          <div
            ref={cardRef}
            id="parent-report-card"
            className="w-full max-w-[360px] rounded-[22px] border border-[#E4DCC8] bg-[#FAF7F0] shadow-sm overflow-hidden flex flex-col space-y-3 p-3.5 select-none"
          >
            {/* 1. Header: #1F5A4E, white text */}
            <div className="bg-[#1F5A4E] rounded-[18px] p-4 text-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold uppercase tracking-wider text-[#9FE1CB]">
                  PROGRESS REPORT
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9FE1CB]/90">
                  QURAN TRACKER
                </span>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-base font-bold text-white shrink-0 overflow-hidden border-2 border-white/20 shadow-xs"
                  style={{ backgroundColor: selectedStudent.color }}
                >
                  {selectedStudent.photoUrl ? (
                    <img
                      src={selectedStudent.photoUrl}
                      alt={selectedStudent.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedStudent.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-[22px] font-bold text-white leading-tight truncate">
                    {selectedStudent.name}
                  </h2>
                  <p className="text-[12px] text-white/80 mt-0.5 truncate font-medium">
                    {formattedHeaderRange}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Three Metric Blocks */}
            <div className="space-y-2.5">
              {/* Metric 1: On Time (Only when trackOnTime is enabled for this student) */}
              {(selectedStudent?.trackOnTime !== undefined
                ? selectedStudent.trackOnTime
                : selectedStudent?.showOnTime !== undefined
                ? selectedStudent.showOnTime
                : true) && (
                <div className="bg-white rounded-[16px] p-3 sm:px-3.5 border border-[#E4DCC8]/60 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-[#EAF6EE] text-[#1D9E75] flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5 stroke-[2.2]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#1F2A3D]">On time</h4>
                        <span className="text-[11px] text-[#5B6478]">{onTimeData.subtext}</span>
                      </div>
                    </div>
                    {onTimeData.level !== 'None' && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${getLevelPillStyle(
                          onTimeData.level
                        )}`}
                      >
                        {onTimeData.level}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between pt-0.5">
                    <span className="text-[30px] font-medium text-[#1F2A3D] leading-none">
                      {onTimeData.text}
                    </span>
                  </div>

                  {/* Progress bar (8px) */}
                  <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: onTimeData.val !== null ? `${Math.min(100, onTimeData.val)}%` : '0%',
                        backgroundColor: getProgressBarColor(onTimeData.val),
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Metric 2: New Memorization */}
              <div className="bg-white rounded-[16px] p-3 sm:px-3.5 border border-[#E4DCC8]/60 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-[#EAF6EE] text-[#1D9E75] flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#1F2A3D]">New memorization</h4>
                      <span className="text-[11px] text-[#5B6478]">{newMemoData.subtext}</span>
                    </div>
                  </div>
                  {newMemoData.level !== 'None' && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${getLevelPillStyle(
                        newMemoData.level
                      )}`}
                    >
                      {newMemoData.level}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between pt-0.5">
                  <span className="text-[30px] font-medium text-[#1F2A3D] leading-none">
                    {newMemoData.text}
                  </span>
                </div>

                {/* Progress bar (8px) */}
                <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: newMemoData.val !== null ? `${Math.min(100, newMemoData.val)}%` : '0%',
                      backgroundColor: getProgressBarColor(newMemoData.val),
                    }}
                  />
                </div>
              </div>

              {/* Metric 3: Review */}
              <div className="bg-white rounded-[16px] p-3 sm:px-3.5 border border-[#E4DCC8]/60 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-[#EAF6EE] text-[#1D9E75] flex items-center justify-center shrink-0">
                      <RotateCw className="w-5 h-5 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#1F2A3D]">Review</h4>
                      <span className="text-[11px] text-[#5B6478]">{reviewData.subtext}</span>
                    </div>
                  </div>
                  {reviewData.level !== 'None' && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${getLevelPillStyle(
                        reviewData.level
                      )}`}
                    >
                      {reviewData.level}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between pt-0.5">
                  <span className="text-[30px] font-medium text-[#1F2A3D] leading-none">
                    {reviewData.text}
                  </span>
                </div>

                {/* Progress bar (8px) */}
                <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: reviewData.val !== null ? `${Math.min(100, reviewData.val)}%` : '0%',
                      backgroundColor: getProgressBarColor(reviewData.val),
                    }}
                  />
                </div>
              </div>

              {/* Metric 4: Video Quizzes (when present) */}
              {videoQuizData && (
                <div className="bg-white rounded-[16px] p-3 sm:px-3.5 border border-[#E4DCC8]/60 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-[#EAF6EE] text-[#0F6E56] flex items-center justify-center shrink-0">
                        <BookOpen className="w-5 h-5 stroke-[2.2]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#1F2A3D]">Video quizzes</h4>
                        <span className="text-[11px] text-[#5B6478]">{videoQuizData.subtext}</span>
                      </div>
                    </div>
                    {videoQuizData.level !== 'None' && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${getLevelPillStyle(
                          videoQuizData.level
                        )}`}
                      >
                        {videoQuizData.level}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between pt-0.5">
                    <span className="text-[30px] font-medium text-[#1F2A3D] leading-none">
                      {videoQuizData.text}
                    </span>
                  </div>

                  {/* Progress bar (8px) out of 10 */}
                  <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-[#0F6E56]"
                      style={{
                        width: `${Math.min(100, Math.round((videoQuizData.avg / 10) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. Day-by-Day Block */}
            <div className="bg-white rounded-[16px] p-3 sm:px-3.5 border border-[#E4DCC8]/60 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F2A3D]">Day by day</span>
                {/* Small Legend */}
                <div className="flex items-center gap-2 text-[10px] text-[#5B6478]">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#1D9E75]" /> 70+
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#EF9F27]" /> 50-69
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#E24B4A]" /> &lt;50
                  </span>
                </div>
              </div>

              {periodEntries.length === 0 ? (
                <p className="text-xs text-gray-400 italic py-2 text-center">
                  No homework days recorded in this period
                </p>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <div className="min-w-fit flex flex-col space-y-1.5 text-xs">
                    {/* Columns header: Day number */}
                    <div className="flex items-center gap-1.5 pl-14">
                      {periodEntries.map((e) => {
                        const dayNum = parseInt(e.date.slice(8), 10);
                        return (
                          <div
                            key={`header-${e.id}`}
                            className="w-5 text-center text-[10px] font-bold text-[#5B6478]"
                          >
                            {dayNum}
                          </div>
                        );
                      })}
                    </div>

                    {/* Row 1: New Memorization */}
                    <div className="flex items-center gap-1.5">
                      <span className="w-14 text-[11px] font-bold text-[#1F2A3D] shrink-0">
                        New
                      </span>
                      <div className="flex items-center gap-1.5">
                        {periodEntries.map((e) => {
                          const dot = getDotStyle(e.hifzGrade);
                          return (
                            <div
                              key={`dot-new-${e.id}`}
                              className="w-5 flex items-center justify-center shrink-0"
                              title={`New: ${e.hifzGrade ?? 'Not graded'}`}
                            >
                              <div
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{
                                  backgroundColor: dot.bg,
                                  border: dot.border,
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 2: Review */}
                    <div className="flex items-center gap-1.5">
                      <span className="w-14 text-[11px] font-bold text-[#1F2A3D] shrink-0">
                        Review
                      </span>
                      <div className="flex items-center gap-1.5">
                        {periodEntries.map((e) => {
                          const dot = getDotStyle(e.murajaaGrade);
                          return (
                            <div
                              key={`dot-rev-${e.id}`}
                              className="w-5 flex items-center justify-center shrink-0"
                              title={`Review: ${e.murajaaGrade ?? 'Not graded'}`}
                            >
                              <div
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{
                                  backgroundColor: dot.bg,
                                  border: dot.border,
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Teacher's Note Block (if note was added) */}
            {addNote && noteText.trim() && (
              <div className="bg-[#FAEEDA] rounded-[16px] p-3 sm:px-3.5 border border-[#854F0B]/15 space-y-1">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#854F0B]">
                  TEACHER&apos;S NOTE
                </span>
                <p
                  dir="auto"
                  className="text-[15px] sm:text-[16px] text-[#412402] leading-relaxed whitespace-pre-wrap font-medium"
                >
                  {noteText.trim()}
                </p>
              </div>
            )}

            {/* 5. Footer: Created <date> */}
            <div className="pt-1 text-center">
              <span className="text-[11px] text-gray-400">
                Created {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>
          </div>

          {/* OUTSIDE THE CARD: Two Action Buttons */}
          <div className="w-full max-w-[360px] flex items-center gap-2.5 mt-3.5 mb-8">
            <button
              type="button"
              onClick={() => setStep('options')}
              className="flex-1 min-h-[48px] rounded-xl border border-[#1F5A4E]/30 bg-white hover:bg-gray-50 text-[#1F5A4E] font-bold text-sm shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveShareImage}
              className="flex-2 min-h-[48px] rounded-xl bg-[#1F5A4E] hover:bg-[#16433a] text-white font-bold text-sm shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
            >
              <Share2 className="w-4 h-4 text-[#9FE1CB]" />
              <span>{isSaving ? 'Generating...' : 'Save / share image'}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
