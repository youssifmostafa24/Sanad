import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  MoreHorizontal,
  Shield,
  ShieldCheck,
  ShieldOff,
  Layers,
  Calendar,
  Settings,
  RotateCcw,
  LogOut,
  KeyRound,
  FileText,
  Undo2,
} from 'lucide-react';
import { Student, AuthState } from '../types';

interface AppBottomBarProps {
  students: Student[];
  activeStudentId: string;
  onSelectStudent: (studentId: string) => void;
  onDoubleTapStudent?: (studentId: string) => void;
  isTeacherMode: boolean;
  onToggleTeacherMode: () => void;
  onOpenTeacherLogin: () => void;
  onOpenVoiceDictation?: () => void;
  onOpenParentReport?: () => void;
  isSupabaseConnected: boolean;
  authState: AuthState;
  onLogout: () => void;
  onOpenPortal: () => void;
  onOpenAttendance?: () => void;
  onOpenStudentSettings?: (student: Student) => void;
  onResetData?: () => void;
  lastUndoLabel?: string | null;
  onUndoLastChange?: () => void;
}

export const AppBottomBar: React.FC<AppBottomBarProps> = ({
  students,
  activeStudentId,
  onSelectStudent,
  onDoubleTapStudent,
  isTeacherMode,
  onToggleTeacherMode,
  onOpenTeacherLogin,
  onOpenVoiceDictation,
  onOpenParentReport,
  isSupabaseConnected,
  authState,
  onLogout,
  onOpenPortal,
  onOpenAttendance,
  onOpenStudentSettings,
  onResetData,
  lastUndoLabel,
  onUndoLastChange,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const lastMenuTapRef = useRef<number>(0);

  const activeStudent = students.find((s) => s.id === activeStudentId) || null;

  const closeMenu = () => {
    setIsMenuOpen(false);
    setIsMoreOpen(false);
    setIsConfirmingReset(false);
  };

  // Close menu on outside click or Escape key
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isConfirmingReset) {
          setIsConfirmingReset(false);
        } else {
          closeMenu();
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen, isConfirmingReset]);

  const handleStudentClick = (studentId: string) => {
    const now = Date.now();
    const timeDiff = now - lastTapRef.current.time;

    if (lastTapRef.current.id === studentId && timeDiff > 0 && timeDiff <= 320) {
      lastTapRef.current = { id: '', time: 0 };
      onDoubleTapStudent?.(studentId);
    } else {
      lastTapRef.current = { id: studentId, time: now };
      onSelectStudent(studentId);
    }
  };

  const handleMenuButtonClick = () => {
    if (isTeacherMode) {
      const now = Date.now();
      const timeDiff = now - lastMenuTapRef.current;

      if (lastMenuTapRef.current > 0 && timeDiff > 0 && timeDiff <= 300) {
        lastMenuTapRef.current = 0;
        closeMenu();
        onOpenPortal();
        return;
      }

      lastMenuTapRef.current = now;
    } else {
      lastMenuTapRef.current = 0;
    }

    if (isMenuOpen) {
      closeMenu();
    } else {
      setIsMenuOpen(true);
    }
  };

  return (
    <footer
      id="app-bottom-bar"
      aria-label="Student Switcher and Navigation"
      style={{
        backgroundColor: '#FBF8F0',
        borderColor: '#E4DCC8',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
      className="shrink-0 w-full z-40 border-t shadow-md select-none"
      dir="ltr"
    >
      <div className="h-14 w-full flex items-center justify-between px-3 max-w-7xl mx-auto gap-2">
        {/* Left: Student Switcher (Full names, 44px pills, 15px/500 text, horizontal scrolling) */}
        <nav
          role="tablist"
          aria-label="Students"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 flex-1 min-w-0 pr-1"
        >
          {students.map((student) => {
            const isActive = student.id === activeStudentId;

            return (
              <button
                key={student.id}
                id={`student-tab-${student.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleStudentClick(student.id)}
                className={`h-11 px-4 rounded-full flex items-center justify-center shrink-0 cursor-pointer select-none touch-manipulation transition-all active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]/40 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0F6E56] text-white shadow-xs'
                    : 'bg-transparent text-[#1F2A3D] hover:bg-black/5'
                }`}
              >
                <span className="text-[15px] font-bold leading-none whitespace-nowrap">
                  {student.name}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Menu Button */}
        <div className="flex items-center shrink-0 relative">
          {/* Menu Button: 40px with three-dots or solid gold circle when teacher mode is ON */}
          <div className="relative" ref={menuRef}>
            <button
              id="bottom-menu-btn"
              type="button"
              onClick={handleMenuButtonClick}
              aria-label={isTeacherMode ? 'Teacher mode active' : 'Menu'}
              aria-expanded={isMenuOpen}
              style={{
                backgroundColor: isTeacherMode ? '#FAC775' : '#EDE4D0',
                color: isTeacherMode ? '#412402' : '#4A3E2D',
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer touch-manipulation relative shadow-xs border border-black/10 hover:brightness-95 outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]/40"
            >
              {isTeacherMode ? (
                <ShieldCheck className="w-5 h-5 text-[#412402]" />
              ) : (
                <MoreVertical className="w-5 h-5 text-[#4A3E2D]" />
              )}

              {/* Status dot on the icon: green = saved/connected, amber = reconnecting */}
              <span
                id="menu-sync-dot"
                className={`absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#FBF8F0] ${
                  isSupabaseConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
                title={isSupabaseConnected ? 'Saved & connected' : 'Reconnecting...'}
              />
            </button>

            {/* Dropdown Menu ABOVE the bar (anchored to the right) */}
            {isMenuOpen && (
              <div
                id="bottom-actions-dropdown"
                role="menu"
                className="absolute bottom-full right-0 mb-2.5 w-[296px] sm:w-[316px] max-w-[calc(100vw-24px)] bg-[#FCFCFA] rounded-[24px] shadow-[0_14px_40px_rgba(0,0,0,0.16)] border border-[#EAE8E1] p-3.5 z-50 text-left space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
              >
                {/* 1. Compact Top Row: Sync status on left + ⋯ button on right */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span
                    className={`text-[13.5px] font-semibold whitespace-nowrap truncate ${
                      isSupabaseConnected ? 'text-[#0E7A2B]' : 'text-amber-700'
                    }`}
                  >
                    {isSupabaseConnected ? 'Saved' : 'Reconnecting...'}
                  </span>

                  <button
                    type="button"
                    aria-label="More options"
                    aria-expanded={isMoreOpen}
                    onClick={() => {
                      setIsMoreOpen((prev) => {
                        if (prev) setIsConfirmingReset(false);
                        return !prev;
                      });
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      isMoreOpen
                        ? 'bg-[#EFECE4] text-[#1F2421]'
                        : 'text-[#1F2421] hover:bg-black/5'
                    }`}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                </div>

                {/* Hidden actions inside ⋯: Exit teacher mode, Reset demo data (with confirmation), Logout */}
                {isMoreOpen && (
                  <div className="border-b border-[#EAE8E1] pb-2.5 px-1 space-y-1">
                    {isTeacherMode ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onToggleTeacherMode();
                        }}
                        className="w-full py-2 px-1.5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-[#1F2421] hover:bg-black/5 cursor-pointer transition-colors"
                      >
                        <ShieldOff className="w-4 h-4 text-[#1F2421] shrink-0" />
                        <span>Exit teacher mode</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          if (authState.role === 'teacher') {
                            onToggleTeacherMode();
                          } else {
                            onOpenTeacherLogin();
                          }
                        }}
                        className="w-full py-2 px-1.5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-[#0B6A53] hover:bg-[#F2F7F5] cursor-pointer transition-colors"
                      >
                        <Shield className="w-4 h-4 text-[#0B6A53] shrink-0" />
                        <span>Teacher mode</span>
                      </button>
                    )}

                    {onResetData && (
                      isConfirmingReset ? (
                        <div className="bg-[#FDF4F4] border border-[#E5C6C6] rounded-[12px] px-2.5 py-2 flex items-center justify-between gap-2 my-0.5">
                          <span className="text-[12px] font-semibold text-[#7A2020] leading-tight">
                            Reset demo data?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setIsConfirmingReset(false)}
                              className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-[11.5px] font-semibold text-[#4A4E4A] hover:bg-gray-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                closeMenu();
                                onResetData();
                              }}
                              className="px-2 py-1 rounded-lg bg-[#9E2A2B] hover:bg-[#822021] text-white text-[11.5px] font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => setIsConfirmingReset(true)}
                          className="w-full py-2 px-1.5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-[#1F2421] hover:bg-black/5 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-4 h-4 text-[#1F2421] shrink-0" />
                          <span>Reset demo data</span>
                        </button>
                      )
                    )}

                    {authState.role !== 'student' ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onLogout();
                        }}
                        className="w-full py-2 px-1.5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-[#8C2626] hover:bg-[#FDF4F4] cursor-pointer transition-colors"
                      >
                        <LogOut className="w-4 h-4 text-[#8C2626] shrink-0" />
                        <span>Logout</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onOpenTeacherLogin();
                        }}
                        className="w-full py-2 px-1.5 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-[#0B6A53] hover:bg-[#F2F7F5] cursor-pointer transition-colors"
                      >
                        <KeyRound className="w-4 h-4 text-[#0B6A53] shrink-0" />
                        <span>Login</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 2. Large green Main Portal button */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    onOpenPortal();
                  }}
                  className="w-full h-[52px] rounded-[16px] bg-[#0B6A53] hover:bg-[#085442] text-white px-4 flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-[0.99] shadow-xs"
                >
                  <Layers className="w-5 h-5 text-white shrink-0" />
                  <span className="text-[18px] font-semibold leading-none">
                    All Students
                  </span>
                </button>

                {/* 3. One row of 3 icons: Attendance, Report, Settings */}
                {(onOpenAttendance ||
                  (isTeacherMode && onOpenParentReport) ||
                  (activeStudent && onOpenStudentSettings)) && (
                  <div className="bg-[#F3F2EE] rounded-[16px] p-1.5 flex items-stretch gap-1">
                    {onOpenAttendance && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onOpenAttendance();
                        }}
                        className="flex-1 min-w-0 py-2.5 px-1 rounded-[12px] hover:bg-black/5 flex flex-col items-center justify-center gap-1 text-[#1F2421] transition-colors cursor-pointer active:scale-[0.98]"
                      >
                        <Calendar className="w-5 h-5 text-[#1F2421] shrink-0" />
                        <span className="text-[12.5px] font-medium leading-tight truncate max-w-full">
                          Attendance
                        </span>
                      </button>
                    )}

                    {isTeacherMode && onOpenParentReport && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onOpenParentReport();
                        }}
                        className="flex-1 min-w-0 py-2.5 px-1 rounded-[12px] hover:bg-black/5 flex flex-col items-center justify-center gap-1 text-[#1F2421] transition-colors cursor-pointer active:scale-[0.98]"
                      >
                        <FileText className="w-5 h-5 text-[#1F2421] shrink-0" />
                        <span className="text-[12.5px] font-medium leading-tight truncate max-w-full">
                          Report
                        </span>
                      </button>
                    )}

                    {activeStudent && onOpenStudentSettings && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          onOpenStudentSettings(activeStudent);
                        }}
                        className="flex-1 min-w-0 py-2.5 px-1 rounded-[12px] hover:bg-black/5 flex flex-col items-center justify-center gap-1 text-[#1F2421] transition-colors cursor-pointer active:scale-[0.98]"
                      >
                        <Settings className="w-5 h-5 text-[#1F2421] shrink-0" />
                        <span className="text-[12.5px] font-medium leading-tight truncate max-w-full">
                          Settings
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* 4. Small Undo button with description of last edit */}
                <button
                  type="button"
                  role="menuitem"
                  disabled={!lastUndoLabel || !onUndoLastChange}
                  onClick={() => {
                    if (!lastUndoLabel || !onUndoLastChange) return;
                    closeMenu();
                    onUndoLastChange();
                  }}
                  className={`w-full h-11 rounded-[14px] bg-white border border-[#E2DFD7] px-3 flex items-center justify-center gap-2 text-[13.5px] font-medium transition-all ${
                    lastUndoLabel && onUndoLastChange
                      ? 'text-[#1F2421] hover:bg-[#F7F6F2] cursor-pointer active:scale-[0.99]'
                      : 'text-[#8C8F8B] opacity-60 cursor-default'
                  }`}
                >
                  <Undo2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {lastUndoLabel ? `Undo · ${lastUndoLabel}` : 'Undo · no recent change'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
