import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  X,
  Camera,
  Upload,
  Sliders,
  Move,
  ZoomIn,
  Trash2,
  Calendar,
  Check,
  Link2,
  AlertTriangle,
  RotateCw,
  Clock,
  Target,
  Sparkles,
  BookOpen,
  BarChart2,
  Play,
  Home,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import { Student, StudentTopNavTab, LearnSection } from '../types';
import { WEEK_DAYS, getAttendanceDaysSummary } from './StudentAttendanceModal';
import { OnTimeBadge } from './OnTimeBadge';

interface StudentSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  familyName?: string;
  familyId?: string;
  isTeacherMode?: boolean;
  onUpdateStudentPhoto?: (studentId: string, photoUrl: string | undefined, position?: string, zoom?: number) => void;
  onUpdateStudentAttendanceDays: (studentId: string, days: number[]) => void;
  onUpdateStudentShareToken?: (studentId: string, newToken: string) => void;
  onUpdateStudentPreferences?: (
    studentId: string,
    preferences: {
      trackOnTime?: boolean;
      showOnTime?: boolean;
      showFocusScore?: boolean;
      focusScore?: number;
      visibleTabs?: StudentTopNavTab[];
      visibleLearnSections?: LearnSection[];
    }
  ) => void;
}

interface NavTabItemConfig {
  id: StudentTopNavTab;
  title: string;
  arabicTitle: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}

const ALL_NAV_TABS: NavTabItemConfig[] = [
  {
    id: 'homework',
    title: 'Homework',
    arabicTitle: 'الواجب اليومي',
    description: 'Daily memorization, review, and extra tasks logging',
    icon: Home,
  },
  {
    id: 'reading',
    title: 'Reading',
    arabicTitle: 'القراءة والتلاوة',
    description: 'Current Tilawa Surah, Ayah tracker & Mushaf reading',
    icon: BookOpen,
  },
  {
    id: 'progress',
    title: 'Progress',
    arabicTitle: 'التقدم والنجوم',
    description: 'Weekly star ratings, evaluations, and progress charts',
    icon: BarChart2,
  },
  {
    id: 'videos',
    title: 'Learn',
    arabicTitle: 'التعلم والدروس',
    description: 'Educational video library and Tajweed rules tracking',
    icon: GraduationCap,
  },
  {
    id: 'notes',
    title: 'Notes',
    arabicTitle: 'الملاحظات ونقاط التركيز',
    description: 'Teacher guidance notes, focus points, and advice',
    icon: Target,
  },
];

const DAY_ARABIC: Record<number, string> = {
  6: 'السبت',
  0: 'الأحد',
  1: 'الاثنين',
  2: 'الثلاثاء',
  3: 'الأربعاء',
  4: 'الخميس',
  5: 'الجمعة',
};

export const StudentSettingsModal: React.FC<StudentSettingsModalProps> = ({
  isOpen,
  onClose,
  student,
  familyName = 'Family',
  familyId,
  isTeacherMode = true,
  onUpdateStudentPhoto,
  onUpdateStudentAttendanceDays,
  onUpdateStudentShareToken,
  onUpdateStudentPreferences,
}) => {
  if (!student) return null;

  // Photo settings local state
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(student.photoUrl);
  const [showPhotoControls, setShowPhotoControls] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [shareToken, setShareToken] = useState<string>(student.shareToken || student.id.slice(0, 8));
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);

  // Parse position e.g. "50% 30%"
  const initialPos = student.photoPosition || 'center 20%';
  const parsePos = (posStr: string): { x: number; y: number } => {
    const parts = posStr.split(' ');
    const x = parseInt(parts[0], 10);
    const y = parseInt(parts[1], 10);
    return {
      x: isNaN(x) ? 50 : x,
      y: isNaN(y) ? 20 : y,
    };
  };

  const { x: defaultX, y: defaultY } = parsePos(initialPos);
  const [posX, setPosX] = useState<number>(defaultX);
  const [posY, setPosY] = useState<number>(defaultY);
  const [zoom, setZoom] = useState<number>(student.photoZoom || 1);

  // Per-Student Preferences State (Track On Time default: true)
  const initialTrackOnTime =
    student.trackOnTime !== undefined
      ? student.trackOnTime
      : student.showOnTime !== undefined
      ? student.showOnTime
      : true;
  const [trackOnTime, setTrackOnTime] = useState<boolean>(initialTrackOnTime);
  const [showOnTime, setShowOnTime] = useState<boolean>(initialTrackOnTime);
  const [showFocusScore, setShowFocusScore] = useState<boolean>(student.showFocusScore || false);
  const [focusScore, setFocusScore] = useState<number>(student.focusScore || 95);
  const [visibleTabs, setVisibleTabs] = useState<StudentTopNavTab[]>(
    student.visibleTabs && student.visibleTabs.length > 0
      ? student.visibleTabs
      : ['homework', 'reading', 'progress', 'videos', 'notes']
  );
  const [visibleLearnSections, setVisibleLearnSections] = useState<LearnSection[]>(
    student.visibleLearnSections && student.visibleLearnSections.length > 0
      ? student.visibleLearnSections
      : ['videos', 'tajweed']
  );

  // Dragging gesture state for direct touch/mouse repositioning
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; startX: number; startY: number }>({
    clientX: 0,
    clientY: 0,
    startX: 50,
    startY: 20,
  });

  const previewBoxRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPhotoUrl(student.photoUrl);
    const { x, y } = parsePos(student.photoPosition || 'center 20%');
    setPosX(x);
    setPosY(y);
    setZoom(student.photoZoom || 1);
    setShareToken(student.shareToken || student.id.slice(0, 8));
    const resolvedTrack =
      student.trackOnTime !== undefined
        ? student.trackOnTime
        : student.showOnTime !== undefined
        ? student.showOnTime
        : true;
    setTrackOnTime(resolvedTrack);
    setShowOnTime(resolvedTrack);
    setShowFocusScore(student.showFocusScore || false);
    setFocusScore(student.focusScore || 95);
    setVisibleTabs(
      student.visibleTabs && student.visibleTabs.length > 0
        ? student.visibleTabs
        : ['homework', 'reading', 'progress', 'videos', 'notes']
    );
    setVisibleLearnSections(
      student.visibleLearnSections && student.visibleLearnSections.length > 0
        ? student.visibleLearnSections
        : ['videos', 'tajweed']
    );
  }, [student]);

  // Attendance days local state
  const studentAttendanceDays = student.attendanceDays || [1, 5];

  const handleToggleDay = (dayIndex: number) => {
    let updated: number[];
    if (studentAttendanceDays.includes(dayIndex)) {
      if (studentAttendanceDays.length <= 1) {
        return; // Keep at least one day
      }
      updated = studentAttendanceDays.filter((d) => d !== dayIndex);
    } else {
      updated = [...studentAttendanceDays, dayIndex].sort((a, b) => a - b);
    }
    onUpdateStudentAttendanceDays(student.id, updated);
  };

  const handleSetPresetDays = (days: number[]) => {
    onUpdateStudentAttendanceDays(student.id, days);
  };

  // Direct Student Link with Token
  const getShareUrl = () => {
    const url = new URL(window.location.origin + window.location.pathname);
    if (familyId) url.searchParams.set('fam', familyId);
    url.searchParams.set('student', student.id);
    if (shareToken) url.searchParams.set('token', shareToken);
    return url.toString();
  };

  const handleCopyLink = () => {
    const url = getShareUrl();
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Preference Handlers with Autosave
  const handleToggleTrackOnTime = (newValue: boolean) => {
    setTrackOnTime(newValue);
    setShowOnTime(newValue);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, {
        trackOnTime: newValue,
        showOnTime: newValue,
      });
    }
  };

  const handleToggleFocusScore = (newValue: boolean) => {
    setShowFocusScore(newValue);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, { showFocusScore: newValue, focusScore });
    }
  };

  const handleFocusScoreChange = (newScore: number) => {
    setFocusScore(newScore);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, { focusScore: newScore });
    }
  };

  const handleToggleTab = (tabId: StudentTopNavTab) => {
    let updated: StudentTopNavTab[];
    if (visibleTabs.includes(tabId)) {
      // Keep at least 1 tab visible
      if (visibleTabs.length <= 1) return;
      updated = visibleTabs.filter((t) => t !== tabId);
    } else {
      // Re-order according to ALL_NAV_TABS order
      const newSet = new Set([...visibleTabs, tabId]);
      updated = ALL_NAV_TABS.map((t) => t.id).filter((id) => newSet.has(id));
    }
    setVisibleTabs(updated);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, { visibleTabs: updated });
    }
  };

  const handleToggleLearnSection = (sec: LearnSection) => {
    let updated: LearnSection[];
    if (visibleLearnSections.includes(sec)) {
      // At least one stays on
      if (visibleLearnSections.length <= 1) return;
      updated = visibleLearnSections.filter((s) => s !== sec);
    } else {
      const order: LearnSection[] = ['videos', 'tajweed'];
      const set = new Set([...visibleLearnSections, sec]);
      updated = order.filter((s) => set.has(s));
    }
    setVisibleLearnSections(updated);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, { visibleLearnSections: updated });
    }
  };

  const handleSetAllTabs = (all: boolean) => {
    const updated = all ? ALL_NAV_TABS.map((t) => t.id) : ['homework'];
    setVisibleTabs(updated as StudentTopNavTab[]);
    if (onUpdateStudentPreferences) {
      onUpdateStudentPreferences(student.id, { visibleTabs: updated as StudentTopNavTab[] });
    }
  };

  // Client-side Image Compression via HTML5 Canvas
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();

      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };

      reader.onerror = (err) => reject(err);

      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        // Use JPEG with 0.85 quality for sharp look and small payload
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
        resolve(compressedBase64);
      };

      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFileError('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP)');
      return;
    }

    setFileError(null);
    setIsCompressing(true);

    try {
      const compressedDataUrl = await compressImage(file);
      setPhotoUrl(compressedDataUrl);
      setShowPhotoControls(true);

      if (onUpdateStudentPhoto) {
        onUpdateStudentPhoto(student.id, compressedDataUrl, `${posX}% ${posY}%`, zoom);
      }
    } catch (err) {
      console.error('Image compression error:', err);
      setFileError('حدث خطأ أثناء معالجة الصورة، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl(undefined);
    setShowPhotoControls(false);
    setPosX(50);
    setPosY(20);
    setZoom(1);

    if (onUpdateStudentPhoto) {
      onUpdateStudentPhoto(student.id, undefined, '50% 20%', 1);
    }
  };

  const handleSaveFraming = (newX = posX, newY = posY, newZoom = zoom) => {
    if (onUpdateStudentPhoto && photoUrl) {
      onUpdateStudentPhoto(student.id, photoUrl, `${newX}% ${newY}%`, newZoom);
    }
  };

  // Drag Gesture Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!photoUrl) return;
    isDraggingRef.current = true;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: posX,
      startY: posY,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current || !previewBoxRef.current) return;
    const box = previewBoxRef.current.getBoundingClientRect();
    const deltaX = e.clientX - dragStartRef.current.clientX;
    const deltaY = e.clientY - dragStartRef.current.clientY;

    const percentX = (deltaX / box.width) * 100;
    const percentY = (deltaY / box.height) * 100;

    const newX = Math.round(Math.max(0, Math.min(100, dragStartRef.current.startX - percentX)));
    const newY = Math.round(Math.max(0, Math.min(100, dragStartRef.current.startY - percentY)));

    setPosX(newX);
    setPosY(newY);
  };

  const handlePointerUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    handleSaveFraming(posX, posY, zoom);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="student-settings-fullscreen"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 15 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 bg-[#F5EFDD] flex flex-col overflow-hidden"
      >
        {/* Sticky App Bar Header */}
        <header className="sticky top-0 z-20 bg-[#FAF6EE]/95 backdrop-blur-md border-b border-[#B8860B]/20 shadow-2xs shrink-0">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-3">
            {/* Left: Back / Close button */}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-2 py-2 px-3 sm:px-4 rounded-xl bg-white/80 hover:bg-white border border-[#B8860B]/30 text-[#0E5C56] font-bold text-xs sm:text-sm shadow-2xs hover:shadow-xs transition-all cursor-pointer group active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#0E5C56] group-hover:-translate-x-0.5 transition-transform" />
              <span>Back</span>
            </button>

            {/* Center: Student Title & Avatar info */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-white shadow-2xs shrink-0 flex items-center justify-center font-bold text-white text-sm overflow-hidden"
                style={{ backgroundColor: student.color }}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={student.name}
                    className="w-full h-full object-cover"
                    style={{
                      objectPosition: `${posX}% ${posY}%`,
                      transform: `scale(${zoom})`,
                    }}
                  />
                ) : (
                  student.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex flex-col">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold text-[#1F2A3D] truncate">
                    {student.name}
                  </h1>
                  {student.arabicName && (
                    <span className="text-xs sm:text-sm font-semibold text-[#0E5C56]" dir="rtl">
                      {student.arabicName}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#5B6478] truncate">
                  Student Settings • {familyName}
                </span>
              </div>
            </div>

            {/* Right: Autosave status & Done button */}
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#16A34A] bg-[#16A34A]/10 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Autosaved</span>
              </span>

              <button
                type="button"
                onClick={onClose}
                className="py-2 px-4 rounded-xl bg-[#0E5C56] hover:bg-[#0A423E] text-[#F1E7CE] font-bold text-xs sm:text-sm shadow-2xs transition-all cursor-pointer active:scale-95"
              >
                Done
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Main Settings Body */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
            {/* =========================================================================
                Section 1: Student Profile Photo & Framing
               ========================================================================= */}
            <section className="bg-white rounded-3xl border border-[#B8860B]/25 p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#B8860B]/15 pb-4">
                <div className="flex items-center gap-2.5 text-[#0E5C56]">
                  <div className="w-8 h-8 rounded-xl bg-[#0E5C56]/10 flex items-center justify-center text-[#0E5C56]">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#1F2A3D]">
                      Student Profile Photo
                    </h2>
                    <p className="text-xs text-[#5B6478]">
                      Custom avatar, positioning & zoom controls
                    </p>
                  </div>
                </div>

                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowPhotoControls(!showPhotoControls)}
                    className="text-xs font-bold text-[#0E5C56] hover:text-[#0A423E] flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#FAF6EE] border border-[#B8860B]/30 hover:bg-[#F3EAD3] transition-colors cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{showPhotoControls ? 'Hide Framing' : 'Adjust Framing'}</span>
                  </button>
                )}
              </div>

              {/* Photo Upload & Preview Row */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                {/* Photo Display / Interactive Framing Box */}
                <div className="relative shrink-0 flex flex-col items-center gap-2">
                  <div
                    ref={previewBoxRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border-2 border-[#B8860B]/30 shadow-xs flex items-center justify-center bg-[#FAF6EE] ${
                      photoUrl && showPhotoControls ? 'cursor-grab active:cursor-grabbing ring-2 ring-[#0E5C56]/40' : ''
                    }`}
                    style={{ backgroundColor: photoUrl ? undefined : student.color }}
                  >
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={student.name}
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none select-none transition-transform duration-75"
                        style={{
                          objectPosition: `${posX}% ${posY}%`,
                          transform: `scale(${zoom})`,
                        }}
                      />
                    ) : (
                      <span className="text-3xl sm:text-4xl font-bold text-white uppercase select-none">
                        {student.name.charAt(0)}
                      </span>
                    )}

                    {/* Drag Guide Hint */}
                    {photoUrl && showPhotoControls && (
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                        <div className="bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1 shadow-sm">
                          <Move className="w-3 h-3" />
                          <span>Drag to reposition</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {photoUrl && (
                    <span className="text-[10px] font-bold text-[#5B6478]">
                      {posX}% • {posY}%
                    </span>
                  )}
                </div>

                {/* Upload Actions & Controls */}
                <div className="flex-1 w-full space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                      id="student-photo-file-input"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isCompressing}
                      className="py-2.5 px-4 rounded-xl bg-[#0E5C56] hover:bg-[#0A423E] text-[#F1E7CE] font-bold text-xs sm:text-sm flex items-center gap-2 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-4 h-4 text-[#B8860B]" />
                      <span>{isCompressing ? 'Compressing...' : photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                    </button>

                    {photoUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="py-2.5 px-3.5 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  {fileError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{fileError}</span>
                    </div>
                  )}

                  {/* Framing Sliders */}
                  {photoUrl && showPhotoControls && (
                    <div className="p-4 bg-[#FAF6EE] border border-[#B8860B]/25 rounded-2xl space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0E5C56] flex items-center gap-1.5">
                          <ZoomIn className="w-3.5 h-3.5" /> Zoom & Focus
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPosX(50);
                            setPosY(20);
                            setZoom(1);
                            handleSaveFraming(50, 20, 1);
                          }}
                          className="text-[11px] font-bold text-[#5B6478] hover:text-[#0E5C56] flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCw className="w-3 h-3" /> Reset
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[#5B6478]">
                          <span>Zoom</span>
                          <span className="font-bold">{zoom.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="2.5"
                          step="0.05"
                          value={zoom}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setZoom(val);
                            handleSaveFraming(posX, posY, val);
                          }}
                          className="w-full accent-[#0E5C56] cursor-pointer"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>



            {/* =========================================================================
                Section 3: Top Navigation Menus Visibility Customization
               ========================================================================= */}
            <section className="bg-white rounded-3xl border border-[#B8860B]/25 p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#B8860B]/15 pb-4">
                <div className="flex items-center gap-2.5 text-[#0E5C56]">
                  <div className="w-8 h-8 rounded-xl bg-[#0E5C56]/10 flex items-center justify-center text-[#0E5C56]">
                    <Sliders className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#1F2A3D]">
                      Top Navigation Tabs Visibility (القوائم العلوية)
                    </h2>
                    <p className="text-xs text-[#5B6478]">
                      Choose which top tabs are visible to this student (e.g. hide Islamic or Reading)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleSetAllTabs(true)}
                    className="text-xs font-bold text-[#0E5C56] hover:text-[#0A423E] py-1.5 px-3 rounded-lg bg-[#FAF6EE] border border-[#B8860B]/30 hover:bg-[#F3EAD3] transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const defaults: StudentTopNavTab[] = ['homework', 'reading', 'progress', 'videos', 'notes'];
                      setVisibleTabs(defaults);
                      if (onUpdateStudentPreferences) {
                        onUpdateStudentPreferences(student.id, { visibleTabs: defaults });
                      }
                    }}
                    className="text-xs font-bold text-[#5B6478] hover:text-[#0E5C56] py-1.5 px-3 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
                  >
                    Default
                  </button>
                </div>
              </div>

              {/* 5 Tabs Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ALL_NAV_TABS.map((tab) => {
                  const isVisible = visibleTabs.includes(tab.id);
                  const Icon = tab.icon;

                  return (
                    <div
                      key={tab.id}
                      className={`rounded-2xl border transition-all select-none overflow-hidden ${
                        isVisible
                          ? 'bg-[#FAF6EE] border-[#0E5C56]/40 shadow-xs'
                          : 'bg-gray-50/70 border-gray-200 opacity-60 hover:opacity-85'
                      }`}
                    >
                      <div
                        onClick={() => handleToggleTab(tab.id)}
                        className="p-3.5 sm:p-4 cursor-pointer flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              isVisible ? 'bg-[#0E5C56] text-white shadow-2xs' : 'bg-gray-200 text-gray-500'
                            }`}
                          >
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs sm:text-sm font-bold text-[#1F2A3D]">
                                {tab.title}
                              </span>
                              <span className="text-[11px] font-semibold text-[#0E5C56]" dir="rtl">
                                {tab.arabicTitle}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5B6478] leading-snug line-clamp-2 mt-0.5">
                              {tab.description}
                            </p>
                          </div>
                        </div>

                        {/* Custom Checkbox/Toggle */}
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-1 transition-colors ${
                            isVisible
                              ? 'bg-[#0E5C56] border-[#0E5C56] text-white'
                              : 'bg-white border-gray-300'
                          }`}
                        >
                          {isVisible && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>

                      {/* Sub-sections controls specifically under Learn (videos) tab when visible */}
                      {tab.id === 'videos' && isVisible && (
                        <div className="px-3.5 pb-3 pt-1 border-t border-[#0E5C56]/15 bg-white/60 space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0E5C56]">
                            Sections (أقسام التعلم)
                          </span>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            {/* Islamic switch (section id: videos) */}
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-[#E4DCC8] flex-1">
                              <span className="text-[11px] font-semibold text-[#1F2A3D]">Islamic</span>
                              <button
                                type="button"
                                role="switch"
                                aria-label="Islamic section"
                                aria-checked={visibleLearnSections.includes('videos')}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLearnSection('videos');
                                }}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  visibleLearnSections.includes('videos') ? 'bg-[#0F6E56]' : 'bg-gray-300'
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                    visibleLearnSections.includes('videos') ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                            </div>

                            {/* Tajweed switch */}
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-[#E4DCC8] flex-1">
                              <span className="text-[11px] font-semibold text-[#1F2A3D]">Tajweed</span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={visibleLearnSections.includes('tajweed')}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLearnSection('tajweed');
                                }}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  visibleLearnSections.includes('tajweed') ? 'bg-[#0F6E56]' : 'bg-gray-300'
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                    visibleLearnSections.includes('tajweed') ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-3 bg-[#FAF6EE] border border-[#B8860B]/20 rounded-xl text-xs text-[#5B6478] flex items-center justify-between">
                <span>Active Visible Tabs:</span>
                <span className="font-bold text-[#0E5C56]">
                  {visibleTabs.length} of {ALL_NAV_TABS.length} enabled
                </span>
              </div>
            </section>

            {/* =========================================================================
                Section 4: Weekly Attendance Days
               ========================================================================= */}
            <section className="bg-white rounded-3xl border border-[#B8860B]/25 p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#B8860B]/15 pb-4">
                <div className="flex items-center gap-2.5 text-[#0E5C56]">
                  <div className="w-8 h-8 rounded-xl bg-[#0E5C56]/10 flex items-center justify-center text-[#0E5C56]">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#1F2A3D]">
                      Weekly Attendance Schedule
                    </h2>
                    <p className="text-xs text-[#5B6478]">
                      Days this student has active Qur&apos;an sessions each week
                    </p>
                  </div>
                </div>
              </div>

              {/* Day selection buttons */}
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
                {WEEK_DAYS.map((day) => {
                  const isSelected = studentAttendanceDays.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => handleToggleDay(day.id)}
                      className={`flex flex-col items-center justify-center py-2.5 sm:py-3.5 px-1 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0E5C56] border-[#0E5C56] text-[#F1E7CE] shadow-xs scale-[1.02]'
                          : 'bg-[#FAF6EE] border-[#B8860B]/30 text-[#5B6478] hover:bg-[#F3EAD3]'
                      }`}
                    >
                      <span className="text-xs sm:text-sm font-bold">{day.short}</span>
                      <span
                        className={`text-[10px] mt-0.5 font-semibold ${
                          isSelected ? 'text-[#F1E7CE]/90' : 'text-[#5B6478]/80'
                        }`}
                        dir="rtl"
                      >
                        {DAY_ARABIC[day.id] || day.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#5B6478]">Presets:</span>
                  <button
                    type="button"
                    onClick={() => handleSetPresetDays([1, 5])}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                      studentAttendanceDays.length === 2 &&
                      studentAttendanceDays.includes(1) &&
                      studentAttendanceDays.includes(5)
                        ? 'bg-[#0E5C56] text-white border-[#0E5C56]'
                        : 'bg-[#FAF6EE] text-[#0E5C56] border-[#B8860B]/30 hover:bg-[#F3EAD3]'
                    }`}
                  >
                    Mon + Fri
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetPresetDays([0, 2, 4])}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                      studentAttendanceDays.length === 3 &&
                      studentAttendanceDays.includes(0) &&
                      studentAttendanceDays.includes(2) &&
                      studentAttendanceDays.includes(4)
                        ? 'bg-[#0E5C56] text-white border-[#0E5C56]'
                        : 'bg-[#FAF6EE] text-[#0E5C56] border-[#B8860B]/30 hover:bg-[#F3EAD3]'
                    }`}
                  >
                    Sun + Tue + Thu
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetPresetDays([6, 1, 3])}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                      studentAttendanceDays.length === 3 &&
                      studentAttendanceDays.includes(6) &&
                      studentAttendanceDays.includes(1) &&
                      studentAttendanceDays.includes(3)
                        ? 'bg-[#0E5C56] text-white border-[#0E5C56]'
                        : 'bg-[#FAF6EE] text-[#0E5C56] border-[#B8860B]/30 hover:bg-[#F3EAD3]'
                    }`}
                  >
                    Sat + Mon + Wed
                  </button>
                </div>

                <div className="text-xs text-[#0E5C56] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#B8860B]/20">
                  <span className="font-semibold">Active Days: </span>
                  <span className="font-bold">{getAttendanceDaysSummary(studentAttendanceDays)}</span>
                </div>
              </div>
            </section>

            {/* =========================================================================
                Section: Track On Time (Per-student setting)
               ========================================================================= */}
            <section className="bg-white rounded-3xl border border-[#B8860B]/25 p-5 sm:p-7 shadow-xs">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#0E5C56]/10 flex items-center justify-center text-[#0E5C56] shrink-0">
                    <Clock className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#1F2A3D]">
                      Track On Time
                    </h2>
                    <p className="text-xs text-[#5B6478] mt-0.5">
                      Show the On Time score on this student&apos;s homework cards
                    </p>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={trackOnTime}
                  aria-label="Track On Time"
                  disabled={!isTeacherMode}
                  onClick={() => isTeacherMode && handleToggleTrackOnTime(!trackOnTime)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isTeacherMode ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                  } ${trackOnTime ? 'bg-[#0E5C56]' : 'bg-gray-300'}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      trackOnTime ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </section>

            {/* =========================================================================
                Section 5: Direct Student Link (Single Copy Button)
               ========================================================================= */}
            <section className="bg-white rounded-3xl border border-[#B8860B]/25 p-5 sm:p-7 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#B8860B]/15 pb-4">
                <div className="flex items-center gap-2.5 text-[#0E5C56]">
                  <div className="w-8 h-8 rounded-xl bg-[#0E5C56]/10 flex items-center justify-center text-[#0E5C56]">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#1F2A3D]">
                      Direct Student Link
                    </h2>
                    <p className="text-xs text-[#5B6478]">
                      Copy shareable direct URL for this student
                    </p>
                  </div>
                </div>
              </div>

              <button
                id="modal-copy-share-btn"
                type="button"
                onClick={handleCopyLink}
                className={`w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs active:scale-[0.99] border ${
                  copiedLink
                    ? 'bg-[#16A34A] text-white border-[#16A34A]'
                    : 'bg-[#0E5C56] hover:bg-[#0A423E] text-[#F1E7CE] border-[#0E5C56]'
                }`}
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4 text-[#B8860B]" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </section>
          </div>
        </main>
      </motion.div>
    </AnimatePresence>
  );
};
