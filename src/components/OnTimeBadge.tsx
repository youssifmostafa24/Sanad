import React, { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import { CustomSelectDropdown, DropdownOption } from './CustomSelectDropdown';

interface OnTimeBadgeProps {
  value: number | null | undefined;
  editable?: boolean;
  onChange?: (val: number | null) => void;
  idPrefix?: string;
  className?: string;
}

export function getOnTimeTheme(val: number | null | undefined) {
  if (val === null || val === undefined) {
    return {
      arcColor: '#94A3B8',
      textColor: 'text-gray-400',
      label: 'غير محدد',
    };
  }
  // Arc color by value: green for 90 and above, orange for 61 to 89, red for 60 and below
  if (val >= 90) {
    return {
      arcColor: '#10B981', // green
      textColor: 'text-emerald-700',
      label: 'حضور دقيق في الموعد',
    };
  }
  if (val >= 61) {
    return {
      arcColor: '#F59E0B', // orange
      textColor: 'text-amber-600',
      label: 'تأخير متوسط',
    };
  }
  return {
    arcColor: '#EF4444', // red
    textColor: 'text-rose-600',
    label: 'تأخير ملحوظ',
  };
}

export const OnTimeBadge: React.FC<OnTimeBadgeProps> = ({
  value,
  editable = false,
  onChange,
  idPrefix = 'ontime',
  className = '',
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const theme = getOnTimeTheme(value);

  // Close info on click outside or Escape
  useEffect(() => {
    if (!showInfo) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowInfo(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInfo(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showInfo]);

  const onTimeOptions: DropdownOption<number | null>[] = [
    {
      value: null,
      label: 'غير محدد',
      badgeContent: '—',
      badgeStyle: 'bg-[#FBF6E8] text-[#5B6478] border-[#B8860B]/20 font-sans',
    },
    {
      value: 100,
      label: '100% (حضور في الموعد)',
      badgeContent: '100%',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-300 font-sans',
    },
    {
      value: 90,
      label: '90% (تأخير خفيف جداً)',
      badgeContent: '90%',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200 font-sans',
    },
    {
      value: 80,
      label: '80% (تأخير 5-10 دقائق)',
      badgeContent: '80%',
      badgeStyle: 'bg-amber-50 text-amber-700 border-amber-300 font-sans',
    },
    {
      value: 70,
      label: '70% (تأخير متوسط)',
      badgeContent: '70%',
      badgeStyle: 'bg-amber-50 text-amber-700 border-amber-300 font-sans',
    },
    {
      value: 60,
      label: '60% (تأخير ملحوظ)',
      badgeContent: '60%',
      badgeStyle: 'bg-rose-50 text-rose-700 border-rose-300 font-sans',
    },
  ];

  // Circle radius and circumference calculation
  const radius = 13.5;
  const circumference = 2 * Math.PI * radius; // ~84.82
  const hasValue = value !== null && value !== undefined;
  const clampedVal = hasValue ? Math.min(100, Math.max(0, value)) : 0;
  const strokeDashoffset = circumference * (1 - clampedVal / 100);

  return (
    <div
      ref={containerRef}
      id={`${idPrefix}-card`}
      onClick={(e) => {
        e.stopPropagation();
        if (!editable) {
          setShowInfo((prev) => !prev);
        } else {
          setIsDropdownOpen((prev) => !prev);
        }
      }}
      role={editable ? 'button' : undefined}
      tabIndex={editable ? 0 : undefined}
      onKeyDown={(e) => {
        if (editable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setIsDropdownOpen((prev) => !prev);
        }
      }}
      className={`relative flex flex-col items-center justify-center rounded-2xl bg-white p-1.5 text-center transition-all duration-200 select-none shrink-0 w-[50px] sm:w-[54px] shadow-2xs border border-gray-100 ${
        editable
          ? 'cursor-pointer hover:ring-2 hover:ring-[#B8860B]/40 active:scale-95'
          : 'cursor-pointer active:scale-95'
      } ${className}`}
      title={
        hasValue
          ? `تقييم الحضور في الموعد (On Time): ${value}% - ${theme.label}`
          : 'تقييم الحضور في الموعد (On Time): غير محدد'
      }
    >
      {/* Label "On Time" above the ring */}
      <span className="text-[9px] sm:text-[9.5px] font-bold text-[#5B6478] tracking-tight leading-none block mb-1">
        On Time
      </span>

      {/* Circular Progress Ring */}
      <div className="relative w-9 h-9 flex items-center justify-center">
        <svg
          className="w-full h-full -rotate-90 transform"
          viewBox="0 0 36 36"
          aria-hidden="true"
        >
          {/* Unfilled track: very light gray-green */}
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke="#E6EDE8"
            strokeWidth="3.2"
          />

          {/* Progress Arc */}
          {hasValue && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke={theme.arcColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300 ease-out"
            />
          )}
        </svg>

        {/* Center Percentage / Value */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span
            className={`font-sans font-bold leading-none tabular-nums ${
              hasValue
                ? clampedVal >= 100
                  ? 'text-[10px] text-[#1F2A3D]'
                  : 'text-[11px] text-[#1F2A3D]'
                : 'text-xs text-gray-400'
            }`}
          >
            {hasValue ? `${clampedVal}%` : '—'}
          </span>
        </div>
      </div>

      {/* Custom Dropdown for Teacher Mode */}
      {editable && onChange && (
        <CustomSelectDropdown<number | null>
          isOpen={isDropdownOpen}
          onClose={() => setIsDropdownOpen(false)}
          triggerRef={containerRef}
          selectedValue={value === undefined ? null : value}
          onSelect={(newVal) => {
            onChange(newVal);
          }}
          title="تقييم الحضور في الموعد"
          width={240}
          align="center"
          dir="rtl"
          idPrefix={idPrefix}
          options={onTimeOptions}
        />
      )}

      {/* Tap Explanation Popover for Students */}
      {showInfo && !editable && (
        <div
          id={`${idPrefix}-info-popover`}
          className="absolute top-full mt-2 left-0 z-50 w-52 bg-[#FAF6EE] text-[#1F2A3D] rounded-2xl shadow-xl border border-[#B8860B]/35 p-3 text-right font-sans select-none animate-in fade-in zoom-in-95 duration-100"
          onClick={(e) => e.stopPropagation()}
          dir="rtl"
        >
          <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-[#B8860B]/20">
            <span className="text-xs font-bold text-[#0E5C56]">تقييم الحضور في الموعد</span>
            <button
              type="button"
              onClick={() => setShowInfo(false)}
              className="p-0.5 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-[#5B6478] leading-relaxed">
            يقيس مدى التزام الطالب بالحضور في بداية وقت الحصة بدقة. النسبة الحالية:{' '}
            <strong className="text-[#0E5C56]">
              {hasValue ? `${value}% (${theme.label})` : 'لم تُسجل بعد'}
            </strong>
          </p>
        </div>
      )}
    </div>
  );
};
