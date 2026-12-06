import React, { useEffect, useMemo } from 'react';
import { Home, BookOpen, BarChart2, GraduationCap, Target } from 'lucide-react';
import { StudentTopNavTab } from '../types';

interface TopNavGridBarProps {
  activeTab: StudentTopNavTab;
  onSelectTab: (tab: StudentTopNavTab) => void;
  visibleTabs?: StudentTopNavTab[];
  unreadNotesCount?: number;
}

interface NavTabConfig {
  id: StudentTopNavTab;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>;
}

const ALL_TABS: NavTabConfig[] = [
  { id: 'homework', label: 'Homework', icon: Home },
  { id: 'reading', label: 'Reading', icon: BookOpen },
  { id: 'progress', label: 'Progress', icon: BarChart2 },
  { id: 'videos', label: 'Learn', icon: GraduationCap },
  { id: 'notes', label: 'Notes', icon: Target },
];

export const TopNavGridBar: React.FC<TopNavGridBarProps> = ({
  activeTab,
  onSelectTab,
  visibleTabs,
  unreadNotesCount = 0,
}) => {
  // Filter tabs according to per-student visibleTabs configuration if provided
  const effectiveTabs = useMemo(() => {
    if (!visibleTabs || visibleTabs.length === 0) {
      return ALL_TABS;
    }
    return ALL_TABS.filter((t) => visibleTabs.includes(t.id));
  }, [visibleTabs]);

  // If the active tab becomes hidden, automatically switch to the first visible one
  useEffect(() => {
    if (effectiveTabs.length > 0 && !effectiveTabs.some((t) => t.id === activeTab)) {
      onSelectTab(effectiveTabs[0].id);
    }
  }, [effectiveTabs, activeTab, onSelectTab]);

  // If only one tab is visible, hide the bar entirely
  if (effectiveTabs.length <= 1) {
    return null;
  }

  // Dynamic grid columns based on number of visible tabs (default: 5 equal columns)
  const gridColsClass =
    effectiveTabs.length === 5
      ? 'grid-cols-5'
      : effectiveTabs.length === 4
      ? 'grid-cols-4'
      : effectiveTabs.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2';

  return (
    <nav
      id="top-nav-grid-bar"
      role="tablist"
      aria-label="App Navigation"
      style={{
        backgroundColor: '#1F5A4E',
        paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))',
        paddingBottom: '10px',
        paddingLeft: '4px',
        paddingRight: '4px',
      }}
      className="shrink-0 w-full z-40 select-none shadow-md"
      dir="ltr"
    >
      <div className="w-full max-w-2xl mx-auto">
        <div className={`grid ${gridColsClass} w-full items-center`}>
          {effectiveTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                id={`top-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(tab.id)}
                className="flex flex-col items-center justify-center min-h-[64px] min-w-[44px] w-full cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-[#E0B84C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1F5A4E] transition-transform active:scale-[0.96] px-0.5 group"
              >
                {/* Tile: 52px wide x 46px high, radius 15px, centered icon 26px */}
                <div
                  className="relative flex items-center justify-center w-[52px] h-[46px] rounded-[15px] transition-all duration-150 shrink-0"
                  style={{
                    backgroundColor: isActive ? '#F5EFDD' : 'rgba(255, 255, 255, 0.14)',
                    boxShadow: isActive ? '0 0 0 2px #E0B84C' : 'none',
                  }}
                >
                  <Icon
                    strokeWidth={2}
                    className="w-[26px] h-[26px] transition-colors duration-150"
                    style={{
                      color: isActive ? '#0E5C56' : '#FFFFFF',
                    }}
                  />

                  {/* Notes unread badge: red #E24B4A, white 11px bold text, min-width 18px, height 18px, radius 9px, with a 2px #1F5A4E outline */}
                  {tab.id === 'notes' && unreadNotesCount > 0 && (
                    <span
                      id="notes-unread-badge"
                      aria-label={`${unreadNotesCount} unread notes`}
                      className="absolute -top-[4px] -right-[3px] flex items-center justify-center px-1 h-[18px] min-w-[18px] rounded-[9px] text-[11px] font-bold text-white leading-none pointer-events-none select-none z-10"
                      style={{
                        backgroundColor: '#E24B4A',
                        boxShadow: '0 0 0 2px #1F5A4E',
                      }}
                    >
                      {unreadNotesCount}
                    </span>
                  )}
                </div>

                {/* Label: 12px, 4px below tile; inactive rgba(255,255,255,.85); active #fff with font-weight 700 */}
                <span
                  className="text-[12px] leading-tight tracking-tight mt-[4px] whitespace-nowrap text-center transition-colors duration-150"
                  style={{
                    color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)',
                    fontWeight: isActive ? 700 : 500,
                  }}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
