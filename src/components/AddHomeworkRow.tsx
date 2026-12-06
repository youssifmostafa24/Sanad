import React, { useState, useRef, useEffect } from 'react';
import { Plus, Copy, Check, X } from 'lucide-react';
import { Entry } from '../types';

interface AddHomeworkRowProps {
  lastEntry?: Entry | null;
  onRepeatLastEntry?: (lastEntry: Entry | null) => void;
  onCopyLastNDays?: (n: number, includeGrades: boolean) => void;
  onOpenVoiceDictation?: () => void;
  isTeacherMode?: boolean;
}

export const AddHomeworkRow: React.FC<AddHomeworkRowProps> = ({
  lastEntry,
  onRepeatLastEntry,
  onCopyLastNDays,
}) => {
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [selectedN, setSelectedN] = useState<number>(3);
  const [includeGrades, setIncludeGrades] = useState<boolean>(true);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close modal on outside click or Escape
  useEffect(() => {
    if (!isCopyModalOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsCopyModalOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCopyModalOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCopyModalOpen]);

  const handleRepeatClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onRepeatLastEntry) {
      onRepeatLastEntry(lastEntry || null);
    }
  };

  const handleExecuteCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onCopyLastNDays) {
      onCopyLastNDays(selectedN, includeGrades);
    }
    setIsCopyModalOpen(false);
  };

  return (
    <div id="add-homework-section" className="w-full mt-2.5 pt-1 relative" dir="rtl">
      {/* Actions Row: Minimal Icon "+" Repeat Button & "Copy last days" Action */}
      <div className="flex justify-center items-center gap-2.5 py-1">
        {/* Quick Add / Repeat Next Single Day */}
        <button
          id="repeat-homework-btn"
          type="button"
          onClick={handleRepeatClick}
          aria-label="تكرار الواجب للحصة القادمة"
          title="تكرار الواجب للحصة القادمة"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white hover:bg-[#F6ECD2] text-[#0E5C56] hover:text-[#0A4540] border-2 border-[#B8860B]/35 hover:border-[#B8860B] shadow-2xs hover:shadow-xs flex items-center justify-center active:scale-90 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5 sm:w-5.5 sm:h-5.5 stroke-[2.5]" />
        </button>

        {/* Copy Last Days Action Button */}
        {onCopyLastNDays && (
          <button
            id="copy-last-days-btn"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsCopyModalOpen((prev) => !prev);
            }}
            aria-label="Copy last days"
            title="نسخ آخر أيام في الحصص القادمة"
            className="h-10 sm:h-11 px-3 sm:px-4 rounded-full bg-white hover:bg-[#F6ECD2] text-[#0E5C56] hover:text-[#0A4540] border-2 border-[#B8860B]/35 hover:border-[#B8860B] shadow-2xs hover:shadow-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer text-xs sm:text-sm font-bold"
          >
            <Copy className="w-4 h-4 text-[#0E5C56] shrink-0" />
            <span>Copy last days</span>
          </button>
        )}
      </div>

      {/* Copy Last N Days Dialog */}
      {isCopyModalOpen && (
        <div
          ref={popoverRef}
          id="copy-last-days-popover"
          className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-50 w-[300px] sm:w-[340px] bg-[#FAF6EE] text-[#1F2A3D] rounded-2xl shadow-2xl border border-[#B8860B]/40 p-4 font-sans select-none animate-in fade-in zoom-in-95 duration-150 text-right"
          onClick={(e) => e.stopPropagation()}
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#B8860B]/20">
            <div className="flex items-center gap-1.5 text-[#0E5C56] font-bold text-sm">
              <Copy className="w-4 h-4 text-[#0E5C56]" />
              <span>نسخ آخر أيام (Copy last days)</span>
            </div>
            <button
              type="button"
              onClick={() => setIsCopyModalOpen(false)}
              className="p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Day Count Picker: 1 to 7 */}
          <div className="space-y-1.5 mb-3">
            <label className="text-xs font-bold text-[#5B6478] block">
              اختر عدد الأيام (Pick N: 1 to 7):
            </label>
            <div className="grid grid-cols-7 gap-1 bg-white p-1 rounded-xl border border-[#B8860B]/25">
              {[1, 2, 3, 4, 5, 6, 7].map((num) => {
                const isSelected = selectedN === num;
                return (
                  <button
                    key={`pick-n-${num}`}
                    type="button"
                    onClick={() => setSelectedN(num)}
                    className={`py-1.5 rounded-lg text-xs font-bold font-sans transition-all cursor-pointer flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#0E5C56] text-white shadow-2xs scale-105'
                        : 'text-[#1F2A3D] hover:bg-slate-100'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Checkbox: "Include grades & On Time" (checked by default) */}
          <label className="flex items-center gap-2 mb-4 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeGrades}
              onChange={(e) => setIncludeGrades(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-[#0E5C56] focus:ring-[#0E5C56] cursor-pointer"
            />
            <span className="text-xs font-bold text-[#1F2A3D]">
              Include grades &amp; On Time (تضمين التقييمات والحضور)
            </span>
          </label>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExecuteCopy}
              className="flex-1 py-2 px-3 rounded-xl bg-[#0E5C56] hover:bg-[#0A4540] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all shadow-2xs"
            >
              <Check className="w-4 h-4" />
              <span>نسخ {selectedN} {selectedN === 1 ? 'يوم' : 'أيام'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCopyModalOpen(false)}
              className="py-2 px-3 rounded-xl bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold cursor-pointer active:scale-95 transition-all"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
