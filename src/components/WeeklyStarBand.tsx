import React, { useState, useEffect, useMemo } from 'react';
import { Check, X, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import {
  HADITH_PRESETS,
  HadithPreset,
  getDefaultHadithForWeek,
} from '../data/starBandPresets';

interface WeeklyStarBandProps {
  stars: number; // 0 to 5
  idPrefix?: string;
  title?: string;
  subtitle?: string;
  isTeacherMode?: boolean;
  isPastWeek?: boolean;
  isManualOverride?: boolean;
  autoStars?: number;
  onUpdateMotivationalMessage?: (newMsg: string, newTitle?: string) => void;
  onSaveWeeklySettings?: (settings: {
    message: string;
    title: string;
    manualStars?: number;
    disableAuto: boolean;
  }) => void;
}

/**
 * Crisp, beautifully proportioned SVG 5-point star:
 * - Filled: solid orange (#F59E0B)
 * - Empty: outlined star (gray-gold stroke #C4A45A, no faded fill)
 * - Half: clearly split half star (left solid orange, full gray-gold outline)
 */
const CrispStar: React.FC<{
  fillRatio: number; // 0 (empty), 0.5 (half), or 1 (full)
  className?: string;
}> = ({ fillRatio, className = 'w-6 h-6 sm:w-7 sm:h-7' }) => {
  const starPath =
    'M12 1.8l3.09 6.26 6.91 1.01-5 4.87 1.18 6.88L12 17.57l-6.18 3.25L7 14.01 2 9.07l6.91-1.01L12 1.8z';

  if (fillRatio >= 1) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${className} shrink-0 drop-shadow-[0_1.5px_3px_rgba(245,158,11,0.35)] transition-transform duration-200 hover:scale-105`}
      >
        <path d={starPath} fill="#F59E0B" stroke="#D97706" strokeWidth="0.8" />
      </svg>
    );
  }

  if (fillRatio >= 0.5) {
    const clipId = `half-star-clip-${Math.random().toString(36).substring(2, 7)}`;
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${className} shrink-0 drop-shadow-[0_1.5px_3px_rgba(245,158,11,0.25)] transition-transform duration-200`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width="12" height="24" />
          </clipPath>
        </defs>
        <path d={starPath} fill="#F59E0B" clipPath={`url(#${clipId})`} />
        <path
          d={starPath}
          fill="none"
          stroke="#C4A45A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Outlined star with gray-gold stroke, no faded fill
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} shrink-0 transition-transform duration-200`}
    >
      <path
        d={starPath}
        fill="none"
        stroke="#C4A45A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const WeeklyStarBand: React.FC<WeeklyStarBandProps> = ({
  stars,
  idPrefix = 'weekly-star-band',
  title,
  subtitle,
  isTeacherMode = false,
  isManualOverride = false,
  onUpdateMotivationalMessage,
  onSaveWeeklySettings,
}) => {
  const clampedStars = Math.max(0, Math.min(5, stars));
  const currentSubtitle = subtitle && subtitle.trim() ? subtitle : '';

  // Auto-pick one hadith per week card, stable for that week
  const defaultHadith = useMemo(() => {
    return getDefaultHadithForWeek(idPrefix);
  }, [idPrefix]);

  const initialEffectiveTitle = useMemo(() => {
    if (title && title.trim().length > 0) return title.trim();
    return `${defaultHadith.hadithText} — ${defaultHadith.source}`;
  }, [title, defaultHadith]);

  // Inline editing state for teacher mode
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(initialEffectiveTitle);
  const [editMessage, setEditMessage] = useState(currentSubtitle);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Manual Override state
  const [disableAutoCalc, setDisableAutoCalc] = useState(isManualOverride);
  const [overrideStars, setOverrideStars] = useState<number>(clampedStars);

  const effectiveStars = disableAutoCalc ? overrideStars : clampedStars;
  const percentage = Math.round((clampedStars / 5) * 100);

  useEffect(() => {
    setEditTitle(initialEffectiveTitle);
    setEditMessage(currentSubtitle);
    setDisableAutoCalc(isManualOverride);
    setOverrideStars(clampedStars);
  }, [title, initialEffectiveTitle, currentSubtitle, isManualOverride, clampedStars]);

  const handleStarClick = (idx: number) => {
    let nextStars = idx;
    if (overrideStars === 0.5 && idx === 1) {
      nextStars = 0;
    } else if (overrideStars === idx) {
      nextStars = idx - 0.5;
    } else {
      nextStars = idx;
    }
    setOverrideStars(nextStars);
  };

  const handleSaveEdit = () => {
    if (onSaveWeeklySettings) {
      onSaveWeeklySettings({
        message: editMessage.trim(),
        title: editTitle.trim(),
        manualStars: overrideStars,
        disableAuto: disableAutoCalc,
      });
    } else if (onUpdateMotivationalMessage) {
      onUpdateMotivationalMessage(editMessage.trim(), editTitle.trim());
    }
    setIsEditing(false);
    setShowSuggestions(false);
  };

  const handleCancelEdit = () => {
    setEditTitle(initialEffectiveTitle);
    setEditMessage(currentSubtitle);
    setDisableAutoCalc(isManualOverride);
    setOverrideStars(clampedStars);
    setIsEditing(false);
    setShowSuggestions(false);
  };

  // Split title into hadith text and source if available
  const { hadithText, sourceText } = useMemo(() => {
    const raw = initialEffectiveTitle;
    const parts = raw.split(/\s*[—–-]\s*/);
    if (parts.length > 1) {
      return {
        hadithText: parts[0].trim(),
        sourceText: parts.slice(1).join(' — ').trim(),
      };
    }
    return { hadithText: raw, sourceText: '' };
  }, [initialEffectiveTitle]);

  return (
    <div
      id={idPrefix}
      className="w-full my-3 px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-gradient-to-r from-[#FFF9E6] via-[#FFF3D6] to-[#FFEEC2] border border-[#F8CB52]/60 shadow-xs relative overflow-hidden transition-all duration-200"
    >
      {/* Editor Trigger for Teachers */}
      {isTeacherMode && !isEditing && (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="absolute top-2 left-2 z-20 text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/90 hover:bg-white text-[#8C6700] border border-[#F8CB52]/70 shadow-2xs cursor-pointer active:scale-95 transition-all"
          title="تعديل الحديث والنجوم"
        >
          تعديل
        </button>
      )}

      {isEditing ? (
        /* Edit Mode */
        <div className="space-y-3 pt-1 text-right" dir="rtl">
          <div className="flex items-center justify-between pb-2 border-b border-[#F8CB52]/40">
            <span className="text-xs font-bold text-[#8C6700]">
              تعديل الحديث الأسبوعي وتقييم النجوم
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-2.5 py-1 rounded-lg bg-[#8C6700] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#735400] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
              <button
                type="button"
                onClick={handleCancelEdit}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#F8CB52] text-[#8C6700] text-xs font-bold hover:bg-[#FAF6EE] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>إلغاء</span>
              </button>
            </div>
          </div>

          {/* Title / Hadith Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#8C6700]">نص الحديث والمصدر:</label>
              <button
                type="button"
                onClick={() => setShowSuggestions(!showSuggestions)}
                className="text-[11px] font-bold text-[#8C6700] underline flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>الأحاديث المقترحة</span>
                {showSuggestions ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>

            <textarea
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              rows={2}
              className="w-full text-xs font-bold p-2 rounded-xl bg-white border border-[#F8CB52] text-[#1F2A3D] focus:outline-none focus:ring-2 focus:ring-[#8C6700]/30 font-sans"
              dir="rtl"
            />

            {/* Presets Suggestions Dropdown */}
            {showSuggestions && (
              <div className="p-2 bg-white rounded-xl border border-[#F8CB52]/70 shadow-xs space-y-1.5 text-right">
                <span className="text-[11px] font-bold text-[#8C6700] block mb-1">
                  اختر من أحاديث فضل القرآن المعتمدة:
                </span>
                <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                  {HADITH_PRESETS.map((p) => {
                    const presetFull = `${p.hadithText} — ${p.source}`;
                    const isSelected = editTitle === presetFull;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setEditTitle(presetFull);
                        }}
                        className={`w-full text-right p-2 rounded-lg text-xs font-bold transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-[#8C6700] text-white shadow-2xs'
                            : 'bg-[#FFFDF7] hover:bg-[#F8EED1] text-[#1F2A3D] border border-[#F8CB52]/30'
                        }`}
                      >
                        <span className="truncate leading-relaxed">{p.hadithText}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-sans shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#8C6700]/10 text-[#8C6700]'
                          }`}
                        >
                          {p.source}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Stars Calculation & Override */}
          <div className="p-2.5 rounded-xl bg-white border border-[#F8CB52]/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#8C6700]">حساب تلقائي:</span>
              <button
                type="button"
                role="switch"
                aria-checked={!disableAutoCalc}
                onClick={() => setDisableAutoCalc(!disableAutoCalc)}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors duration-200 cursor-pointer flex items-center ${
                  !disableAutoCalc ? 'bg-[#FF9400] justify-end' : 'bg-gray-300 justify-start'
                }`}
              >
                <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            {disableAutoCalc && (
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((idx) => {
                  const isFull = overrideStars >= idx;
                  const isHalf = !isFull && overrideStars >= idx - 0.5;
                  const fillRatio = isFull ? 1 : isHalf ? 0.5 : 0;
                  return (
                    <button
                      key={`edit-star-${idx}`}
                      type="button"
                      onClick={() => handleStarClick(idx)}
                      className="cursor-pointer hover:scale-110 active:scale-95"
                    >
                      <CrispStar fillRatio={fillRatio} className="w-6 h-6" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Visual Display: Wraps naturally, card grows in height, width fixed */
        <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 w-full">
          {/* Right/Title (in RTL natural flow): Hadith in Arabic with source in small muted text */}
          <div className="flex-1 min-w-[160px] py-0.5" dir="rtl">
            <h3 className="text-[14px] sm:text-[15.5px] md:text-[16.5px] font-bold text-[#8C6700] leading-snug font-sans break-words inline">
              {hadithText}
            </h3>
            {sourceText && (
              <span className="text-[11px] sm:text-xs text-[#8C6700]/75 font-normal mr-2 inline-block whitespace-nowrap">
                — {sourceText}
              </span>
            )}
          </div>

          {/* Left/Stars: Clearer stars + Percentage next to them */}
          <div
            className="flex items-center gap-1.5 shrink-0 select-none py-0.5 justify-end"
            dir="ltr"
          >
            {[1, 2, 3, 4, 5].map((index) => {
              const isFull = effectiveStars >= index;
              const isHalf = !isFull && effectiveStars >= index - 0.5;
              const fillRatio = isFull ? 1 : isHalf ? 0.5 : 0;

              return (
                <CrispStar
                  key={index}
                  fillRatio={fillRatio}
                  className="w-5.5 h-5.5 sm:w-6.5 sm:h-6.5 aspect-square shrink-0"
                />
              );
            })}

            {/* Percentage next to stars (stars / 5 * 100, e.g. 4.5 stars = 90%) */}
            <span className="font-sans font-bold text-sm sm:text-base text-[#8C6700] ml-1 tabular-nums">
              {percentage}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
