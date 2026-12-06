import React, { useState, useEffect, useRef } from 'react';
import { Mic, Check, BookOpen, X, Eye, Plus, Code, Upload, Trash2, Maximize2, Minimize2, ExternalLink } from 'lucide-react';
import { Student, TajweedTopic, TajweedStatus } from '../types';
import {
  fetchTajweedLessonsFromSupabase,
  upsertTajweedLessonInSupabase,
  deleteTajweedLessonFromSupabase,
} from '../services/supabaseService';

export const INITIAL_TAJWEED_TOPICS: TajweedTopic[] = [
  {
    id: 'noon_sakina',
    title: 'أحكام النون الساكنة والتنوين',
    subtitle: '4 rules · الإظهار، الإدغام، الإقلاب، الإخفاء',
    htmlContent: `
      <div style="font-family: system-ui, -apple-system, sans-serif; direction: rtl; text-align: right; padding: 16px; color: #1F2A27; line-height: 1.8;">
        <h2 style="color: #0F6E56; border-bottom: 2px solid #E4DCC8; padding-bottom: 8px; margin-top: 0;">أحكام النون الساكنة والتنوين</h2>
        <p>للنون الساكنة والتنوين أربعة أحكام عند ملاقاة حروف الهجاء:</p>
        <ol style="padding-right: 20px;">
          <li style="margin-bottom: 12px;"><strong>الإظهار الحلقي:</strong> وحروفه ستة مجموعة في أوائل كلمات: (أخي هاك علما حازه غير خاسر) [ء، هـ، ع، ح، غ، خ].</li>
          <li style="margin-bottom: 12px;"><strong>الإدغام:</strong> وحروفه ستة مجموعة في كلمة (يرملون)، وينقسم إلى إدغام بغنة (ينمو) وإدغام بغير غنة (ل، ر).</li>
          <li style="margin-bottom: 12px;"><strong>الإقلاب:</strong> وله حرف واحد وهو (الباء)، وتقلب النون أو التنوين ميماً مخفاة بغنة.</li>
          <li style="margin-bottom: 12px;"><strong>الإخفاء الحقيقي:</strong> وحروفه خمسة عشر، وهي الباقية من حروف الهجاء مجموعة في أوائل كلمات بيت: (صف ذا ثنا كم جاد شخص قد سما دم طيبا زد في تقى ضع ظالما).</li>
        </ol>
      </div>
    `,
  },
  {
    id: 'mudood',
    title: 'المدود',
    subtitle: 'Rules of elongation · الأصلي والفرعي',
    htmlContent: `
      <div style="font-family: system-ui, -apple-system, sans-serif; direction: rtl; text-align: right; padding: 16px; color: #1F2A27; line-height: 1.8;">
        <h2 style="color: #0F6E56; border-bottom: 2px solid #E4DCC8; padding-bottom: 8px; margin-top: 0;">أحكام المدود</h2>
        <p>المد لغة هو الزيادة، واصطلاحاً هو إطالة الصوت بحرف من حروف المد الثلاثة (الألف الساكنة المفتوح ما قبلها، الواو الساكنة المضموم ما قبلها، الياء الساكنة المكسور ما قبلها).</p>
        <ul style="padding-right: 20px;">
          <li style="margin-bottom: 10px;"><strong>المد الأصلي (الطبيعي):</strong> ما لا تقوم ذات الحرف إلا به ولا يتوقف على سبب، ومقداره حركتان.</li>
          <li style="margin-bottom: 10px;"><strong>المد الفرعي:</strong> ما زاد عن الطبيعي بسبب همز (متصل، منفصل، بدل) أو سكون (عارض للسكون، لازم).</li>
        </ul>
      </div>
    `,
  },
];

interface TajweedViewProps {
  student: Student | null;
  isTeacherMode: boolean;
}

const STORAGE_PREFIX = 'sanad_tajweed_status_';
const CUSTOM_TOPICS_KEY = 'sanad_tajweed_custom_topics_v1';

export const TajweedView: React.FC<TajweedViewProps> = ({ student, isTeacherMode }) => {
  const studentId = student?.id || 'guest';
  const storageKey = `${STORAGE_PREFIX}${studentId}`;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Topics state (initial + any custom added topics)
  const [topics, setTopics] = useState<TajweedTopic[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_TOPICS_KEY);
      if (saved) {
        const parsed: TajweedTopic[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge custom user topics with updated initial topics (filtering out any legacy qalqalah)
          const initialIds = new Set(INITIAL_TAJWEED_TOPICS.map((t) => t.id));
          const customOnly = parsed.filter((t) => !initialIds.has(t.id) && t.id !== 'qalqalah');
          return [...INITIAL_TAJWEED_TOPICS, ...customOnly];
        }
      }
    } catch {}
    return INITIAL_TAJWEED_TOPICS;
  });

  const [statuses, setStatuses] = useState<Record<string, TajweedStatus>>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) return JSON.parse(stored);
    } catch {}
    return {
      noon_sakina: 'not_started',
      mudood: 'not_started',
    };
  });

  // Modal states
  const [activeLesson, setActiveLesson] = useState<TajweedTopic | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newHtml, setNewHtml] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Sync with Supabase on mount
  useEffect(() => {
    let isMounted = true;
    deleteTajweedLessonFromSupabase('qalqalah').catch(() => {});
    fetchTajweedLessonsFromSupabase().then((remoteLessons) => {
      if (!isMounted || !remoteLessons || remoteLessons.length === 0) return;
      setTopics((prev) => {
        const initialIds = new Set(INITIAL_TAJWEED_TOPICS.map((t) => t.id));
        const cleanRemote = remoteLessons.filter((l) => l.id !== 'qalqalah');
        const remoteMap = new Map(cleanRemote.map((l) => [l.id, l]));

        // Keep local custom topics if not on remote, push them to remote
        const existingCustom = prev.filter((t) => !initialIds.has(t.id) && t.id !== 'qalqalah');
        const merged: TajweedTopic[] = [...cleanRemote];
        for (const local of existingCustom) {
          if (!remoteMap.has(local.id)) {
            merged.push(local);
            upsertTajweedLessonInSupabase(local).catch(() => {});
          }
        }
        const updated = [...INITIAL_TAJWEED_TOPICS, ...merged];
        try {
          localStorage.setItem(CUSTOM_TOPICS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        setStatuses(JSON.parse(stored));
      } else {
        setStatuses({
          noon_sakina: 'not_started',
          mudood: 'not_started',
        });
      }
    } catch {}
  }, [storageKey]);

  const cycleStatus = (topicId: string) => {
    if (!isTeacherMode) return;
    const current = statuses[topicId] || 'not_started';
    let next: TajweedStatus = 'learning';
    if (current === 'not_started') next = 'learning';
    else if (current === 'learning') next = 'mastered';
    else if (current === 'mastered') next = 'not_started';

    const updated = { ...statuses, [topicId]: next };
    setStatuses(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {}
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const text = await file.text();

      // Extract title from <title> if present
      const titleMatch = text.match(/<title[^>]*>([^<]+)<\/title>/i);
      const defaultTitle = titleMatch ? titleMatch[1].trim() : file.name.replace(/\.[^/.]+$/, '');

      setNewTitle(defaultTitle || 'درس تجويد');
      setNewSubtitle('HTML Lesson');
      setNewHtml(text);
      setShowAddModal(true);
    } catch (err) {
      console.error('Failed to read file:', err);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveCustomLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newTopic: TajweedTopic = {
      id: `lesson_${Date.now()}`,
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || 'HTML Lesson',
      htmlContent: newHtml.trim(),
      createdAt: new Date().toISOString(),
    };

    const updated = [...topics, newTopic];
    setTopics(updated);
    try {
      localStorage.setItem(CUSTOM_TOPICS_KEY, JSON.stringify(updated));
    } catch {}

    // Persist to Supabase if connected
    upsertTajweedLessonInSupabase(newTopic).catch(() => {});

    setNewTitle('');
    setNewSubtitle('');
    setNewHtml('');
    setShowAddModal(false);
  };

  const handleDeleteLesson = async (topicId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this custom lesson?')) return;

    const initialIds = new Set(INITIAL_TAJWEED_TOPICS.map((t) => t.id));
    if (initialIds.has(topicId)) return; // Don't delete built-ins

    const updated = topics.filter((t) => t.id !== topicId);
    setTopics(updated);
    try {
      localStorage.setItem(CUSTOM_TOPICS_KEY, JSON.stringify(updated));
    } catch {}

    deleteTajweedLessonFromSupabase(topicId).catch(() => {});
    if (activeLesson?.id === topicId) {
      setActiveLesson(null);
    }
  };

  const openLessonInNewTab = (lesson: TajweedTopic) => {
    if (!lesson.htmlContent) return;
    const blob = new Blob([lesson.htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const getStatusConfig = (status: TajweedStatus) => {
    switch (status) {
      case 'mastered':
        return {
          label: 'Mastered',
          bg: '#E1F5EE',
          text: '#085041',
          hasCheck: true,
        };
      case 'learning':
        return {
          label: 'Learning',
          bg: '#FAEEDA',
          text: '#633806',
          hasCheck: false,
        };
      case 'not_started':
      default:
        return {
          label: 'Not started',
          bg: '#F1EFE8',
          text: '#444441',
          hasCheck: false,
        };
    }
  };

  return (
    <div className="w-full flex flex-col space-y-3 pb-8">
      {/* Hidden file input for uploading .html files */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm"
        className="hidden"
        onChange={handleFilePicked}
      />

      {/* Teacher Actions Row */}
      {isTeacherMode && (
        <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
          <span className="text-[12px] font-medium text-[#5E6B66]">
            {topics.length} Tajweed lessons
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[#0F6E56] bg-white border border-[#0F6E56]/40 hover:bg-[#EEF3F0] shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Upload an .html file directly from your computer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isUploading ? 'Reading file...' : 'Upload .html file'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewTitle('');
                setNewSubtitle('');
                setNewHtml('');
                setShowAddModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium text-white bg-[#0F6E56] hover:bg-[#1F5A4E] shadow-2xs transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Lesson</span>
            </button>
          </div>
        </div>
      )}

      {/* Topic Cards List */}
      {topics.map((topic) => {
        const status = statuses[topic.id] || 'not_started';
        const config = getStatusConfig(status);
        const hasContent = Boolean(topic.htmlContent);
        const isBuiltIn = ['noon_sakina', 'mudood'].includes(topic.id);

        return (
          <div
            key={topic.id}
            className="w-full bg-white rounded-2xl p-3 sm:p-3.5 border border-[#E4DCC8]/70 shadow-2xs flex items-center justify-between gap-3 min-w-0 transition-all hover:border-[#0F6E56]/40"
          >
            {/* Left: icon square + title & subtitle (clickable to view lesson if available) */}
            <div
              onClick={() => {
                if (hasContent) setActiveLesson(topic);
              }}
              className={`flex items-center gap-3 min-w-0 flex-1 ${
                hasContent ? 'cursor-pointer group' : ''
              }`}
            >
              <div
                className="w-[42px] h-[42px] rounded-xl flex items-center justify-center shrink-0 transition-colors group-hover:bg-[#E1F5EE]"
                style={{ backgroundColor: '#EEF3F0' }}
              >
                <BookOpen className="w-5 h-5 text-[#0F6E56]" />
              </div>

              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <h3
                    dir="auto"
                    className="text-[15px] sm:text-[16px] font-bold text-[#1F2A27] truncate leading-snug group-hover:text-[#0F6E56] transition-colors"
                  >
                    {topic.title}
                  </h3>
                  {hasContent && (
                    <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F6E56] bg-[#E1F5EE] px-2 py-0.5 rounded-full">
                      <Eye className="w-3 h-3" />
                      View
                    </span>
                  )}
                </div>
                <span className="text-[12px] text-[#5E6B66] truncate mt-0.5">
                  {topic.subtitle}
                </span>
              </div>
            </div>

            {/* Right: view lesson, delete (custom), and status chip */}
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
              {hasContent && (
                <button
                  type="button"
                  onClick={() => setActiveLesson(topic)}
                  title="View lesson"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#0F6E56] hover:bg-[#EEF3F0] transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}

              {isTeacherMode && !isBuiltIn && (
                <button
                  type="button"
                  onClick={(e) => handleDeleteLesson(topic.id, e)}
                  title="Delete custom lesson"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#A34E36] hover:bg-[#FBEAE5] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              {isTeacherMode ? (
                <button
                  type="button"
                  onClick={() => cycleStatus(topic.id)}
                  title="Tap to change status"
                  className="min-h-[44px] px-3.5 flex items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-all active:scale-95 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                  style={{
                    backgroundColor: config.bg,
                    color: config.text,
                    height: '32px',
                  }}
                >
                  {config.hasCheck && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  <span>{config.label}</span>
                </button>
              ) : (
                <div
                  className="px-3.5 h-[28px] flex items-center justify-center gap-1.5 rounded-full text-[12px] font-medium select-none pointer-events-none"
                  style={{
                    backgroundColor: config.bg,
                    color: config.text,
                  }}
                >
                  {config.hasCheck && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  <span>{config.label}</span>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Lesson View Modal */}
      {activeLesson && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div
            className={`bg-white flex flex-col shadow-2xl overflow-hidden border border-[#E4DCC8] transition-all duration-200 ${
              isFullscreen
                ? 'fixed inset-0 w-full h-full rounded-none max-w-none max-h-none'
                : 'rounded-3xl w-full max-w-4xl h-[92vh]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E4DCC8]/70 bg-[#F5EFE0]/40 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0F6E56] flex items-center justify-center text-white shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 dir="auto" className="text-[16px] sm:text-[17px] font-bold text-[#1F2A27] truncate">
                    {activeLesson.title}
                  </h3>
                  <p className="text-[12px] text-[#5E6B66] truncate">{activeLesson.subtitle}</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {activeLesson.htmlContent && (
                  <button
                    type="button"
                    onClick={() => openLessonInNewTab(activeLesson)}
                    title="Open in new tab (افتح في نافذة مستقلة)"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F6E56] hover:bg-[#EEF3F0] transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  title={isFullscreen ? 'Exit full screen' : 'Full screen'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#5E6B66] hover:bg-[#E4DCC8]/50 hover:text-[#1F2A27] transition-colors cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveLesson(null);
                    setIsFullscreen(false);
                  }}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#5E6B66] hover:bg-[#E4DCC8]/50 hover:text-[#1F2A27] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Lesson Body: renders pure HTML document untouched in iframe */}
            <div className="flex-1 overflow-hidden bg-white p-0 relative">
              {activeLesson.htmlContent ? (
                <iframe
                  title={activeLesson.title}
                  srcDoc={
                    activeLesson.htmlContent.trim().toLowerCase().startsWith('<!doctype') ||
                    activeLesson.htmlContent.trim().toLowerCase().startsWith('<html')
                      ? activeLesson.htmlContent
                      : `
                        <!DOCTYPE html>
                        <html dir="rtl" lang="ar">
                        <head>
                          <meta charset="utf-8">
                          <meta name="viewport" content="width=device-width, initial-scale=1.0">
                          <style>
                            body {
                              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                              line-height: 1.8;
                              color: #1F2A27;
                              margin: 0;
                              padding: 16px;
                              background: transparent;
                            }
                            h1, h2, h3, h4 { color: #0F6E56; margin-top: 1em; margin-bottom: 0.5em; }
                            p { margin-bottom: 1em; }
                            ul, ol { padding-right: 24px; padding-left: 0; }
                            li { margin-bottom: 8px; }
                            table { width: 100%; border-collapse: collapse; margin: 1em 0; }
                            th, td { border: 1px solid #E4DCC8; padding: 8px 12px; text-align: right; }
                            th { background: #F5EFE0; color: #0F6E56; }
                          </style>
                        </head>
                        <body>
                          ${activeLesson.htmlContent}
                        </body>
                        </html>
                      `
                  }
                  className="w-full h-full border-none block"
                  sandbox="allow-same-origin allow-scripts allow-popups allow-modals allow-forms"
                />
              ) : (
                <div className="text-center py-12 text-[#5E6B66]">
                  No content available for this lesson yet.
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-2.5 border-t border-[#E4DCC8]/70 bg-[#F5EFE0]/30 flex items-center justify-between shrink-0">
              <span className="text-[12px] text-[#5E6B66]">
                Interactive HTML Lesson
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveLesson(null);
                  setIsFullscreen(false);
                }}
                className="px-5 py-1.5 rounded-xl bg-[#0F6E56] text-white font-medium text-[13px] hover:bg-[#1F5A4E] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Lesson Modal (Teacher Only) */}
      {showAddModal && isTeacherMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-[#E4DCC8]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DCC8]/70 bg-[#F5EFE0]/40">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0F6E56] flex items-center justify-center text-white shrink-0">
                  <Code className="w-5 h-5" />
                </div>
                <h3 className="text-[17px] font-bold text-[#1F2A27]">Add HTML Lesson</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#5E6B66] hover:bg-[#E4DCC8]/50 hover:text-[#1F2A27] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Upload Box */}
            <div className="p-4 bg-[#F5EFE0]/30 border-b border-[#E4DCC8]/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[13px] text-[#1F2A27]">
                <Upload className="w-4 h-4 text-[#0F6E56]" />
                <span>Have an existing <strong>.html</strong> file on your computer?</span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#0F6E56]/40 hover:bg-[#EEF3F0] text-[#0F6E56] text-[12px] font-semibold transition-colors cursor-pointer shrink-0"
              >
                Choose File
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveCustomLesson} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#1F2A27] mb-1">
                  Lesson Title (عنوان الدرس) *
                </label>
                <input
                  type="text"
                  required
                  dir="auto"
                  placeholder="e.g. أحكام الميم الساكنة"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#D3CDBB] bg-[#FDFBF7] text-[#1F2A27] text-[14px] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#1F2A27] mb-1">
                  Subtitle / Summary (وصف مختصر)
                </label>
                <input
                  type="text"
                  dir="auto"
                  placeholder="e.g. 5 letters · Interactive lesson"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#D3CDBB] bg-[#FDFBF7] text-[#1F2A27] text-[14px] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[13px] font-medium text-[#1F2A27]">
                    HTML Content (محتوى الدرس بصيغة HTML) *
                  </label>
                  {newHtml && (
                    <span className="text-[11px] text-[#0F6E56] font-medium">
                      {(newHtml.length / 1024).toFixed(1)} KB loaded
                    </span>
                  )}
                </div>
                <textarea
                  required
                  rows={8}
                  dir="auto"
                  placeholder="<!DOCTYPE html><html>... ضع كود الـ HTML هنا بالكامل ...</html>"
                  value={newHtml}
                  onChange={(e) => setNewHtml(e.target.value)}
                  className="w-full p-3 font-mono text-[12px] leading-relaxed rounded-xl border border-[#D3CDBB] bg-[#FDFBF7] text-[#1F2A27] focus:outline-none focus:border-[#0F6E56]"
                />
                <p className="text-[11px] text-[#5E6B66] mt-1">
                  You can paste your complete raw HTML file here (including inline styles, scripts, fonts, etc.). It will render exactly as designed.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-[#5E6B66] hover:bg-[#E4DCC8]/40 text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#1F5A4E] text-white text-[14px] font-medium transition-colors cursor-pointer shadow-2xs"
                >
                  Save Lesson
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
