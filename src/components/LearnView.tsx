import React, { useState, useEffect } from 'react';
import { Play, Mic } from 'lucide-react';
import { Student, LearnSection } from '../types';
import { StudentVideosView } from './StudentVideosView';
import { TajweedView } from './TajweedView';

interface LearnViewProps {
  student: Student | null;
  isTeacherMode: boolean;
  allStudents?: Student[];
}

export const LearnView: React.FC<LearnViewProps> = ({
  student,
  isTeacherMode,
  allStudents,
}) => {
  // Configured visible sections for this student (default: both on)
  const visibleSections: LearnSection[] =
    student?.visibleLearnSections && student.visibleLearnSections.length > 0
      ? student.visibleLearnSections
      : ['videos', 'tajweed'];

  // Session-persisted selected segment
  const [activeSection, setActiveSection] = useState<LearnSection>(() => {
    try {
      const saved = sessionStorage.getItem('sanad_learn_section');
      if (saved === 'videos' || saved === 'tajweed') {
        return saved;
      }
    } catch {}
    return 'videos';
  });

  // Ensure activeSection is one of the visible sections
  useEffect(() => {
    if (!visibleSections.includes(activeSection)) {
      if (visibleSections.length > 0) {
        setActiveSection(visibleSections[0]);
      }
    }
  }, [visibleSections, activeSection]);

  const handleSelectSection = (sec: LearnSection) => {
    setActiveSection(sec);
    try {
      sessionStorage.setItem('sanad_learn_section', sec);
    } catch {}
  };

  const showSegmentControl = visibleSections.length > 1;
  const currentSectionToRender: LearnSection = showSegmentControl
    ? activeSection
    : (visibleSections[0] || 'videos');

  return (
    <div className="w-full flex flex-col space-y-3">
      {/* 2-segment control if both sections are enabled */}
      {showSegmentControl && (
        <div className="w-full flex justify-center pt-0.5 pb-1">
          <div
            role="tablist"
            aria-label="Learn Sections"
            className="inline-flex items-center bg-white border border-[#E4DCC8] rounded-[22px] p-[3px] shadow-2xs max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-label="Islamic"
              aria-selected={currentSectionToRender === 'videos'}
              onClick={() => handleSelectSection('videos')}
              className={`h-[40px] px-5 rounded-[19px] text-[14px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer min-w-[120px] select-none ${
                currentSectionToRender === 'videos'
                  ? 'bg-[#0F6E56] text-white shadow-2xs'
                  : 'bg-transparent text-[#1F2A27] hover:bg-[#F5EFE0]/60'
              }`}
            >
              <Play
                className={`w-[17px] h-[17px] ${
                  currentSectionToRender === 'videos' ? 'fill-current' : ''
                }`}
              />
              <span>Islamic</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentSectionToRender === 'tajweed'}
              onClick={() => handleSelectSection('tajweed')}
              className={`h-[40px] px-5 rounded-[19px] text-[14px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer min-w-[120px] select-none ${
                currentSectionToRender === 'tajweed'
                  ? 'bg-[#0F6E56] text-white shadow-2xs'
                  : 'bg-transparent text-[#1F2A27] hover:bg-[#F5EFE0]/60'
              }`}
            >
              <Mic className="w-[17px] h-[17px]" />
              <span>Tajweed</span>
            </button>
          </div>
        </div>
      )}

      {/* Render active segment */}
      {currentSectionToRender === 'videos' ? (
        <StudentVideosView
          student={student}
          isTeacherMode={isTeacherMode}
          allStudents={allStudents}
        />
      ) : (
        <TajweedView
          student={student}
          isTeacherMode={isTeacherMode}
        />
      )}
    </div>
  );
};
