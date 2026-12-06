import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  Check,
  Plus,
  Trash2,
  Pencil,
  MoreVertical,
  Link as LinkIcon,
  ScrollText,
  BookOpen,
  Landmark,
  Moon,
  Clock,
  X,
  Sparkles,
  Share2,
  CheckCircle2,
  ExternalLink,
  Copy,
  ChevronDown,
} from 'lucide-react';
import { Student, VideoLesson, VideoCategory } from '../types';
import {
  fetchVideosFromSupabase,
  upsertVideoInSupabase,
  updateVideoWatchedInSupabase,
  updateVideoSharedInSupabase,
  deleteVideoFromSupabase,
} from '../services/supabaseService';

interface StudentVideosViewProps {
  student: Student | null;
  isTeacherMode: boolean;
  allStudents?: Student[];
}

const STORAGE_KEY_VIDEOS = 'sanad_video_lessons_v1';

// Seed initial videos with English YouTube titles and categories
const INITIAL_SEEDED_VIDEOS: VideoLesson[] = [
  {
    id: 'vid-seed-1',
    title: 'Stories of the Prophets: Prophet Yusuf (AS) - Complete Animated Series',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    category: 'Quran stories',
    notes: 'Listen attentively and reflect on patience and trust in Allah',
    createdAt: '2026-09-01',
    sharedStudentIds: ['student-sulayman', 'student-ibrahim', 'student-ali', 'student-yusuf', 'student-hayaa'],
    watchedByStudentIds: ['student-sulayman'],
  },
  {
    id: 'vid-seed-2',
    title: 'Tafseer Surah Al-Mulk - Complete Breakdown & Verses Meanings',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    category: 'Tafseer',
    notes: 'Vocabulary meaning and reflection on the protection of the grave',
    createdAt: '2026-09-10',
    sharedStudentIds: ['student-sulayman', 'student-ibrahim', 'student-ali'],
    watchedByStudentIds: [],
  },
  {
    id: 'vid-seed-3',
    title: 'The Prophetic Biography: The Life of Prophet Muhammad (PBUH) in Makkah',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    category: 'Seerah',
    notes: 'Key events of early revelation and persevering in Makkah',
    createdAt: '2026-09-15',
    sharedStudentIds: ['student-sulayman', 'student-ali'],
    watchedByStudentIds: ['student-ali'],
  },
];

// YouTube ID extractor: supports watch?v=, youtu.be/, /shorts/, /embed/, /live/
export function getYouTubeId(url?: string): string | null {
  if (!url) return null;
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regExp);
  return match && match[1] ? match[1] : null;
}

/**
 * Extracts only the part of the title BEFORE the first "|" (trimmed).
 * If there is no "|", shows the whole title. If the result is empty, shows the full title.
 * Used on every card and in the Video of the day card; stored title is never changed.
 */
export function shortTitle(title?: string): string {
  if (!title) return '';
  const trimmed = title.trim();
  const pipeIndex = trimmed.indexOf('|');
  if (pipeIndex === -1) return trimmed;
  const before = trimmed.substring(0, pipeIndex).trim();
  return before.length > 0 ? before : trimmed;
}

/**
 * Score badge classes based on quiz score (0-10)
 */
export function getScoreBadgeClasses(score: number): string {
  if (score >= 7) {
    return 'bg-[#E1F5EE] text-[#085041]';
  }
  if (score >= 5) {
    return 'bg-[#FAEEDA] text-[#633806]';
  }
  return 'bg-[#FCEBEB] text-[#791F1F]';
}

// Category filter configuration with Lucide icons
const FILTER_CHIPS = [
  { id: 'all', label: 'All', icon: null },
  { id: 'Seerah', label: 'Seerah', icon: ScrollText },
  { id: 'Tafseer', label: 'Tafseer', icon: BookOpen },
  { id: 'Islamic Stories', label: 'Islamic Stories', icon: Moon },
  { id: 'Quran stories', label: 'Quran stories', icon: Landmark },
] as const;

export function matchesCategory(videoCategory: string | undefined, filterId: string): boolean {
  if (filterId === 'all') return true;
  const cat = (videoCategory || '').trim().toLowerCase();
  if (filterId === 'Seerah') {
    return cat === 'سيرة' || cat === 'seerah';
  }
  if (filterId === 'Tafseer') {
    return cat === 'تفسير' || cat === 'tafseer';
  }
  if (filterId === 'Islamic Stories') {
    return cat === 'islamic stories' || cat === 'islamic_stories';
  }
  if (filterId === 'Quran stories' || filterId === 'Stories') {
    return (
      cat === 'قصص قرآني' ||
      cat === 'stories' ||
      cat === 'quran stories' ||
      cat === 'quran_stories' ||
      cat === 'قصص'
    );
  }
  return cat === filterId.toLowerCase();
}

export function getCategoryInfo(category?: string): {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  const cat = (category || '').trim().toLowerCase();
  if (cat === 'سيرة' || cat === 'seerah') {
    return { label: 'Seerah', Icon: ScrollText };
  }
  if (cat === 'تفسير' || cat === 'tafseer') {
    return { label: 'Tafseer', Icon: BookOpen };
  }
  if (cat === 'islamic stories' || cat === 'islamic_stories') {
    return { label: 'Islamic Stories', Icon: Moon };
  }
  if (
    cat === 'قصص قرآني' ||
    cat === 'stories' ||
    cat === 'quran stories' ||
    cat === 'quran_stories' ||
    cat === 'قصص'
  ) {
    return { label: 'Quran stories', Icon: Landmark };
  }
  return { label: category || 'Stories', Icon: Landmark };
}

// Format date to "10 Sep"
export function formatAddedDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
}


// Reusable Video Thumbnail component
const VideoThumbnail: React.FC<{
  url?: string;
  width: number;
  height: number;
  playSize: number;
  isWatched?: boolean;
}> = ({ url, width, height, playSize, isWatched }) => {
  const [imgError, setImgError] = useState(false);
  const videoId = useMemo(() => getYouTubeId(url), [url]);

  const thumbUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null;

  return (
    <div
      style={{ width: `${width}px`, height: `${height}px` }}
      className="relative shrink-0 rounded-[10px] overflow-hidden bg-gradient-to-br from-[#1F5A4E] to-[#3C8F7B] flex items-center justify-center select-none"
    >
      {thumbUrl && !imgError && (
        <img
          src={thumbUrl}
          alt=""
          loading="lazy"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {/* Centered white round play button */}
      <div
        style={{ width: `${playSize}px`, height: `${playSize}px` }}
        className="relative z-10 rounded-full bg-white shadow-xs flex items-center justify-center"
      >
        <Play
          style={{
            width: `${Math.round(playSize * 0.44)}px`,
            height: `${Math.round(playSize * 0.44)}px`,
          }}
          className="text-[#0E5C56] fill-[#0E5C56] ml-0.5"
        />
      </div>
      {/* Watched check badge on top-left if watched */}
      {isWatched && (
        <div className="absolute top-1 left-1 z-10 w-5 h-5 rounded-full bg-[#1D9E75] text-white flex items-center justify-center shadow-xs">
          <Check className="w-3 h-3 stroke-[3]" />
        </div>
      )}
    </div>
  );
};

export const StudentVideosView: React.FC<StudentVideosViewProps> = ({
  student,
  isTeacherMode,
}) => {
  // Master video lessons state loaded from localStorage
  const [videos, setVideos] = useState<VideoLesson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_VIDEOS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load video lessons from storage:', e);
    }
    return INITIAL_SEEDED_VIDEOS;
  });

  // Save to localStorage on change (as local cache)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_VIDEOS, JSON.stringify(videos));
    } catch (e) {
      console.warn('Failed to save video lessons:', e);
    }
  }, [videos]);

  // Load from Supabase on mount
  useEffect(() => {
    let isMounted = true;
    fetchVideosFromSupabase().then((remoteVideos) => {
      if (isMounted && remoteVideos && remoteVideos.length > 0) {
        setVideos(remoteVideos);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Selected Category filter chip: 'all' | 'Seerah' | 'Tafseer' | 'Islamic Stories' | 'Quran stories'
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // List container ref and narrow container detection (< 520px) via ResizeObserver
  const listContainerRef = useRef<HTMLDivElement>(null);
  const [isNarrow, setIsNarrow] = useState<boolean>(false);

  useEffect(() => {
    const el = listContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setIsNarrow(entry.contentRect.width < 520);
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Bulk-select mode (teacher mode only)
  const [isSelectMode, setIsSelectMode] = useState<boolean>(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<Set<string>>(new Set());

  // Modal State for Add / Edit Video
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [formData, setFormData] = useState<{
    title: string;
    url: string;
    category: VideoCategory;
    notes: string;
    shareWithCurrentStudent: boolean;
  }>({
    title: '',
    url: '',
    category: 'Islamic Stories',
    notes: '',
    shareWithCurrentStudent: true,
  });

  // Three-dots dropdown state
  const [openMenuVideoId, setOpenMenuVideoId] = useState<string | null>(null);
  const [copiedVideoId, setCopiedVideoId] = useState<string | null>(null);

  // Delete confirmation dialog state
  const [videoToDelete, setVideoToDelete] = useState<VideoLesson | null>(null);

  // Settings Popup State (Teacher Mode Only)
  const [popupVideo, setPopupVideo] = useState<VideoLesson | null>(null);
  const [popupTitle, setPopupTitle] = useState<string>('');
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState<boolean>(false);
  const [isCopiedInPopup, setIsCopiedInPopup] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const titleSaveTimerRef = useRef<any>(null);
  const savedStatusTimerRef = useRef<any>(null);
  const typeDropdownRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  // Toast / feedback message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Lock page scroll behind settings popup
  useEffect(() => {
    if (popupVideo) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [popupVideo]);

  // Close type dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    };
    if (isTypeDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isTypeDropdownOpen]);

  // Close dropdown or modal on outside click or Escape
  useEffect(() => {
    const handleClickOutside = () => {
      setOpenMenuVideoId(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuVideoId(null);
        if (videoToDelete) {
          setVideoToDelete(null);
        } else if (isTypeDropdownOpen) {
          setIsTypeDropdownOpen(false);
        } else if (popupVideo) {
          handleClosePopup();
        } else if (isModalOpen) {
          setIsModalOpen(false);
        }
      }
    };
    if (openMenuVideoId) {
      document.addEventListener('click', handleClickOutside);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuVideoId, videoToDelete, popupVideo, isModalOpen, isTypeDropdownOpen]);

  const currentStudentId = student?.id || '';
  const studentName = student ? student.arabicName || student.name : 'Student';

  // Student progress calculation (student view and parent view)
  const studentTotalSharedVideos = useMemo(() => {
    if (!currentStudentId) return [];
    return videos.filter((v) => v.sharedStudentIds?.includes(currentStudentId));
  }, [videos, currentStudentId]);

  const studentWatchedCount = useMemo(() => {
    if (!currentStudentId) return 0;
    return studentTotalSharedVideos.filter((v) =>
      v.watchedByStudentIds?.includes(currentStudentId)
    ).length;
  }, [studentTotalSharedVideos, currentStudentId]);

  const progressPercent =
    studentTotalSharedVideos.length > 0
      ? Math.round((studentWatchedCount / studentTotalSharedVideos.length) * 100)
      : 0;

  // Combined filtered videos:
  // - Teacher mode: shows ALL videos of the library, filtered by type chip
  // - Student/Parent mode: only videos shared with this student, filtered by type chip
  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (isTeacherMode) {
        // Type chip filter
        if (!matchesCategory(v.category, selectedCategory)) {
          return false;
        }
        return true;
      } else {
        // Student / Parent mode: only videos shared with this student
        if (!currentStudentId || !v.sharedStudentIds?.includes(currentStudentId)) {
          return false;
        }
        // Type chip filter
        if (!matchesCategory(v.category, selectedCategory)) {
          return false;
        }
        return true;
      }
    });
  }, [videos, isTeacherMode, currentStudentId, selectedCategory]);

  // Toggle watched state for current student (teacher mode only)
  const handleToggleWatched = (videoId: string) => {
    if (!currentStudentId) return;

    let updatedWatched: string[] = [];
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const alreadyWatched = v.watchedByStudentIds?.includes(currentStudentId);
        updatedWatched = alreadyWatched
          ? (v.watchedByStudentIds || []).filter((id) => id !== currentStudentId)
          : [...(v.watchedByStudentIds || []), currentStudentId];

        return {
          ...v,
          watchedByStudentIds: updatedWatched,
        };
      })
    );

    // Sync to Supabase
    updateVideoWatchedInSupabase(videoId, updatedWatched);

    const targetVideo = videos.find((v) => v.id === videoId);
    const isNowWatched = !targetVideo?.watchedByStudentIds?.includes(currentStudentId);
    showToast(isNowWatched ? 'Marked as listened' : 'Unmarked as listened');
  };

  // Toggle share with current student
  const handleToggleShareWithCurrentStudent = (videoId: string) => {
    if (!currentStudentId) return;

    let updatedShared: string[] = [];
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const alreadyShared = v.sharedStudentIds?.includes(currentStudentId);
        updatedShared = alreadyShared
          ? (v.sharedStudentIds || []).filter((id) => id !== currentStudentId)
          : [...(v.sharedStudentIds || []), currentStudentId];

        return {
          ...v,
          sharedStudentIds: updatedShared,
        };
      })
    );

    // Sync to Supabase
    updateVideoSharedInSupabase(videoId, updatedShared);

    const targetVideo = videos.find((v) => v.id === videoId);
    const isNowShared = !targetVideo?.sharedStudentIds?.includes(currentStudentId);
    showToast(isNowShared ? `Shared with ${studentName}` : `Removed from ${studentName}`);
  };

  // Bulk selection toggles
  const handleToggleSelectVideo = (videoId: string) => {
    setSelectedVideoIds((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) {
        next.delete(videoId);
      } else {
        next.add(videoId);
      }
      return next;
    });
  };

  const handleSelectAllInFilter = () => {
    const allIds = new Set(filteredVideos.map((v) => v.id));
    setSelectedVideoIds(allIds);
  };

  // Bulk share / unshare actions
  const handleBulkShareAction = (shouldShare: boolean) => {
    if (!currentStudentId || selectedVideoIds.size === 0) return;
    const count = selectedVideoIds.size;

    setVideos((prev) =>
      prev.map((v) => {
        if (!selectedVideoIds.has(v.id)) return v;
        const alreadyShared = v.sharedStudentIds?.includes(currentStudentId);
        let newShared = v.sharedStudentIds || [];
        if (shouldShare && !alreadyShared) {
          newShared = [...newShared, currentStudentId];
        } else if (!shouldShare && alreadyShared) {
          newShared = newShared.filter((id) => id !== currentStudentId);
        }
        updateVideoSharedInSupabase(v.id, newShared);
        return { ...v, sharedStudentIds: newShared };
      })
    );

    showToast(
      shouldShare
        ? `Shared ${count} ${count === 1 ? 'video' : 'videos'} with ${studentName}`
        : `Unshared ${count} ${count === 1 ? 'video' : 'videos'} from ${studentName}`
    );
    setSelectedVideoIds(new Set());
  };

  // Open modal to add new video
  const handleOpenAddModal = () => {
    setEditingVideoId(null);
    setFormData({
      title: '',
      url: '',
      category: 'Islamic Stories',
      notes: '',
      shareWithCurrentStudent: true,
    });
    setIsModalOpen(true);
  };

  // Open modal to edit existing video
  const handleOpenEditModal = (video: VideoLesson) => {
    setEditingVideoId(video.id);
    const catInfo = getCategoryInfo(video.category);
    setFormData({
      title: video.title,
      url: video.url,
      category: (catInfo.label as VideoCategory) || 'Islamic Stories',
      notes: video.notes || '',
      shareWithCurrentStudent: Boolean(
        currentStudentId && video.sharedStudentIds?.includes(currentStudentId)
      ),
    });
    setIsModalOpen(true);
  };

  // Copy video link handler
  const handleCopyLink = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedVideoId(id);
      showToast('Link copied');
      setTimeout(() => {
        setCopiedVideoId(null);
        setOpenMenuVideoId(null);
      }, 1200);
    } catch (err) {
      console.warn('Failed to copy link:', err);
    }
  };

  // Save video form
  const handleSaveVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    const formattedUrl = formData.url.trim() || '#';

    if (editingVideoId) {
      // Update
      const target = videos.find((v) => v.id === editingVideoId);
      let shared = target?.sharedStudentIds || [];
      if (currentStudentId) {
        if (formData.shareWithCurrentStudent && !shared.includes(currentStudentId)) {
          shared = [...shared, currentStudentId];
        } else if (!formData.shareWithCurrentStudent && shared.includes(currentStudentId)) {
          shared = shared.filter((id) => id !== currentStudentId);
        }
      }

      const updatedVideo: VideoLesson = {
        ...(target || {
          id: editingVideoId,
          createdAt: new Date().toISOString().split('T')[0],
          watchedByStudentIds: [],
        }),
        title: formData.title.trim(),
        url: formattedUrl,
        category: formData.category,
        notes: formData.notes.trim() || undefined,
        sharedStudentIds: shared,
      };

      setVideos((prev) => prev.map((v) => (v.id === editingVideoId ? updatedVideo : v)));
      upsertVideoInSupabase(updatedVideo);
      showToast('Video updated');
    } else {
      // Add new
      const newVideo: VideoLesson = {
        id: `vid-${Date.now()}`,
        title: formData.title.trim(),
        url: formattedUrl,
        category: formData.category,
        notes: formData.notes.trim() || undefined,
        createdAt: new Date().toISOString().split('T')[0],
        sharedStudentIds:
          formData.shareWithCurrentStudent && currentStudentId ? [currentStudentId] : [],
        watchedByStudentIds: [],
      };
      setVideos((prev) => [newVideo, ...prev]);
      upsertVideoInSupabase(newVideo);
      showToast('Video added');
    }

    setIsModalOpen(false);
  };

  // Delete video handler
  const handleDeleteVideo = (videoId: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    deleteVideoFromSupabase(videoId);
    if (popupVideo?.id === videoId) {
      setPopupVideo(null);
    }
    showToast('Video deleted');
  };

  // Open Settings Popup for a video (Teacher Mode Only)
  const handleOpenSettingsPopup = (video: VideoLesson) => {
    setPopupVideo(video);
    setPopupTitle(video.title);
    setIsTypeDropdownOpen(false);
    setIsCopiedInPopup(false);
    setSaveStatus('idle');
  };

  // Close Settings Popup & flush pending title edits
  const handleClosePopup = () => {
    if (titleSaveTimerRef.current) {
      clearTimeout(titleSaveTimerRef.current);
    }
    if (popupVideo && popupTitle.trim() && popupTitle.trim() !== popupVideo.title) {
      persistVideoChange({ ...popupVideo, title: popupTitle.trim() });
    }
    setPopupVideo(null);
    setIsTypeDropdownOpen(false);
    setIsCopiedInPopup(false);
  };

  // Autosave helper for Settings Popup
  const persistVideoChange = async (updatedVideo: VideoLesson) => {
    setSaveStatus('saving');
    // 1. Update state
    setVideos((prev) => prev.map((v) => (v.id === updatedVideo.id ? updatedVideo : v)));
    setPopupVideo(updatedVideo);

    // 2. Persist to Supabase
    try {
      const ok = await upsertVideoInSupabase(updatedVideo);
      if (ok) {
        setSaveStatus('saved');
        if (savedStatusTimerRef.current) clearTimeout(savedStatusTimerRef.current);
        savedStatusTimerRef.current = setTimeout(() => {
          setSaveStatus('idle');
        }, 1500);
      } else {
        setSaveStatus('error');
      }
    } catch (err) {
      console.warn('Error saving video changes:', err);
      setSaveStatus('error');
    }
  };

  const handleRetrySave = () => {
    if (popupVideo) {
      persistVideoChange(popupVideo);
    }
  };

  // Title change in popup (debounce 500ms)
  const handleTitleChangeInPopup = (newTitle: string) => {
    setPopupTitle(newTitle);
    if (titleSaveTimerRef.current) {
      clearTimeout(titleSaveTimerRef.current);
    }
    titleSaveTimerRef.current = setTimeout(() => {
      if (popupVideo && newTitle.trim()) {
        persistVideoChange({ ...popupVideo, title: newTitle.trim() });
      }
    }, 500);
  };

  // Title blur in popup (save immediately)
  const handleTitleBlurInPopup = () => {
    if (titleSaveTimerRef.current) {
      clearTimeout(titleSaveTimerRef.current);
    }
    if (popupVideo && popupTitle.trim() && popupTitle.trim() !== popupVideo.title) {
      persistVideoChange({ ...popupVideo, title: popupTitle.trim() });
    }
  };

  // Type selection in popup
  const handleSelectCategoryInPopup = (cat: VideoCategory) => {
    if (!popupVideo) return;
    setIsTypeDropdownOpen(false);
    const updated: VideoLesson = {
      ...popupVideo,
      category: cat,
    };
    persistVideoChange(updated);
  };

  // Copy full URL in popup
  const handleCopyUrlInPopup = async (url: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = url;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setIsCopiedInPopup(true);
      setTimeout(() => setIsCopiedInPopup(false), 1500);
    } catch (err) {
      console.warn('Failed to copy URL:', err);
    }
  };

  // Share toggle in popup
  const handleToggleShareInPopup = () => {
    if (!currentStudentId || !popupVideo) return;
    const isShared = popupVideo.sharedStudentIds?.includes(currentStudentId);
    const newShared = isShared
      ? popupVideo.sharedStudentIds.filter((id) => id !== currentStudentId)
      : [...(popupVideo.sharedStudentIds || []), currentStudentId];

    const updated: VideoLesson = {
      ...popupVideo,
      sharedStudentIds: newShared,
    };
    persistVideoChange(updated);
  };

  // Listened toggle in popup
  const handleToggleWatchedInPopup = () => {
    if (!currentStudentId || !popupVideo) return;
    const isWatched = popupVideo.watchedByStudentIds?.includes(currentStudentId);
    const newWatched = isWatched
      ? popupVideo.watchedByStudentIds.filter((id) => id !== currentStudentId)
      : [...(popupVideo.watchedByStudentIds || []), currentStudentId];

    const updated: VideoLesson = {
      ...popupVideo,
      watchedByStudentIds: newWatched,
    };
    persistVideoChange(updated);
  };

  // Quiz score selection in popup (1-10)
  const handleSelectQuizScoreInPopup = (scoreNum: number) => {
    if (!currentStudentId || !popupVideo) return;
    const currentScore =
      popupVideo.quizScores?.[currentStudentId] ?? (popupVideo.quizScore ?? null);
    const isAlreadySelected = currentScore === scoreNum;
    const newScore = isAlreadySelected ? null : scoreNum;

    const updatedQuizScores = {
      ...(popupVideo.quizScores || {}),
      [currentStudentId]: newScore,
    };

    // Tapping a number saves that score AND ALSO turns "Listened" ON (and Share is not changed).
    let newWatched = popupVideo.watchedByStudentIds || [];
    if (newScore !== null && !newWatched.includes(currentStudentId)) {
      newWatched = [...newWatched, currentStudentId];
    }

    const updated: VideoLesson = {
      ...popupVideo,
      quizScores: updatedQuizScores,
      quizScore: newScore,
      watchedByStudentIds: newWatched,
    };
    persistVideoChange(updated);
  };

  // Render Category Filter Chips row
  const renderFilterChips = () => (
    <div
      role="toolbar"
      aria-label="Filter videos by category"
      className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-1 w-full"
    >
      {FILTER_CHIPS.map((chip) => {
        const isSelected = selectedCategory === chip.id;
        const IconComponent = chip.icon;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => setSelectedCategory(chip.id)}
            className={`h-[36px] rounded-[18px] px-3.5 text-[13.5px] font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56] ${
              isSelected
                ? 'bg-[#E1F5EE] border border-[#9FE1CB] text-[#085041] shadow-2xs font-semibold'
                : 'bg-white border border-[#E4DCC8] text-[#444441] hover:bg-[#F5EFE0]'
            }`}
          >
            {IconComponent && <IconComponent className="w-[15px] h-[15px] shrink-0" />}
            <span>{chip.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div id="student-videos-view" className="space-y-3.5 w-full max-w-full pb-20" dir="ltr">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[#0F6E56] text-white text-[13px] font-medium rounded-full shadow-lg border border-[#3C8F7B]/40 animate-fade-in flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FAEEDA]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =========================================================================
          TEACHER CONTROLS (Teacher Mode Only)
         ========================================================================= */}
      {isTeacherMode && (
        <div className="space-y-3">
          {/* 1. Add button (46px high, #0F6E56, right-aligned on its own row above type chips) */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="h-[46px] px-5 rounded-[14px] bg-[#0F6E56] hover:bg-[#0A4E3D] text-white font-medium text-[14px] inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer shrink-0 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          {/* 2. Type chips */}
          {renderFilterChips()}

          {/* 3. Line with result count + Select toggle */}
          <div className="flex items-center justify-between px-1 text-[13px]">
            <span className="text-gray-500 font-medium">
              {filteredVideos.length} {filteredVideos.length === 1 ? 'video' : 'videos'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsSelectMode((prev) => !prev);
                setSelectedVideoIds(new Set());
              }}
              className="text-[#0F6E56] font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56] rounded px-1.5 py-0.5"
            >
              {isSelectMode ? 'Done' : 'Select'}
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          STUDENT / PARENT VIEW HEADER
         ========================================================================= */}
      {!isTeacherMode && (
        <div className="space-y-3">
          {/* Watched progress block (hide if no videos) */}
          {studentTotalSharedVideos.length > 0 && (
            <div className="bg-white rounded-[14px] p-[10px_14px] border border-[#E4DCC8] shadow-2xs">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#1F2A27]">
                  <strong className="font-medium">{studentWatchedCount}</strong> of{' '}
                  <strong className="font-medium">{studentTotalSharedVideos.length}</strong> watched
                </span>
                <span className="text-gray-500 font-medium">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full bg-[#E8EFEB] rounded-full overflow-hidden mt-2">
                <div
                  style={{ width: `${progressPercent}%` }}
                  className="h-full bg-[#1D9E75] rounded-full transition-all duration-300"
                />
              </div>
            </div>
          )}

          {/* Type chips */}
          {renderFilterChips()}

          {/* Count line */}
          <div className="px-1 text-[13px] text-gray-500 font-medium">
            {filteredVideos.length} {filteredVideos.length === 1 ? 'video' : 'videos'}
          </div>
        </div>
      )}

      {/* =========================================================================
          THE UNIFIED CARD LIST (Scaled by 1.5x)
         ========================================================================= */}
      {filteredVideos.length === 0 ? (
        <div className="py-12 px-4 text-center text-[13px] text-gray-500 bg-white/50 rounded-[16px] border border-dashed border-[#E4DCC8]">
          {selectedCategory !== 'all'
            ? 'No videos match this filter'
            : isTeacherMode
            ? 'No videos in library'
            : 'No videos shared yet'}
        </div>
      ) : (
        <div ref={listContainerRef} className="@container space-y-4 w-full">
          {filteredVideos.map((item) => {
            const isSharedWithCurrent = Boolean(
              currentStudentId && item.sharedStudentIds?.includes(currentStudentId)
            );
            const isWatchedByCurrent = Boolean(
              currentStudentId && item.watchedByStudentIds?.includes(currentStudentId)
            );
            const { label: categoryLabel, Icon: CategoryIcon } = getCategoryInfo(item.category);
            const isSelectedInBulk = selectedVideoIds.has(item.id);

            const itemScore =
              item.quizScores?.[currentStudentId] ?? (item.quizScore ?? null);
            const hasScore = typeof itemScore === 'number';

            const videoId = getYouTubeId(item.url);
            const thumbUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null;

            const handleCardClick = () => {
              if (isTeacherMode) {
                handleOpenSettingsPopup(item);
              } else {
                window.open(item.url, '_blank', 'noopener,noreferrer');
              }
            };

            /* -----------------------------------------------------------------
               NARROW CONTAINERS (under 520px, phones): STACKED LAYOUT
               - full-width 16:9 thumbnail on top (radius 15px, no overlay)
               - short title (20px, weight 700, line-clamp 2)
               - meta row (chip 32px high, text 15px, indicators 22px)
               ----------------------------------------------------------------- */
            if (isNarrow) {
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={handleCardClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardClick();
                    }
                  }}
                  className={`w-full bg-white rounded-[24px] p-[15px] flex flex-col gap-[14px] border border-[#ECE6D8] shadow-xs cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56] relative ${
                    isTeacherMode && !isSharedWithCurrent ? 'opacity-80' : ''
                  }`}
                >
                  {/* Checkbox in bulk-select mode (Teacher mode only) */}
                  {isTeacherMode && isSelectMode && (
                    <div
                      className="absolute top-6 left-6 z-10 bg-white/95 backdrop-blur-xs p-1.5 rounded-xl shadow-md border border-[#ECE6D8]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelectedInBulk}
                        onChange={() => handleToggleSelectVideo(item.id)}
                        className="w-[22px] h-[22px] rounded accent-[#0F6E56] cursor-pointer"
                      />
                    </div>
                  )}

                  {/* THUMBNAIL: full-width 16:9, radius 15px, no overlay, no play button */}
                  <div className="w-full aspect-[16/9] rounded-[15px] overflow-hidden select-none bg-gradient-to-br from-[#1F5A4E] to-[#3C8F7B] shrink-0 relative">
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  {/* Title: 20px, weight 700, line-clamp 2 */}
                  <h4
                    dir="auto"
                    className="text-[20px] font-bold text-[#1F2A27] line-clamp-2 leading-[1.35]"
                  >
                    {shortTitle(item.title)}
                  </h4>

                  {/* Meta row: chip 32px high, text 15px, indicators 22px */}
                  <div className="flex items-center gap-[10px] min-w-0">
                    <span className="h-[32px] rounded-[16px] bg-[#F1EFE8] text-[#444441] text-[15px] px-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 select-none">
                      <CategoryIcon className="w-[16px] h-[16px]" />
                      <span>{categoryLabel}</span>
                    </span>

                    <div className="ml-auto flex items-center gap-[8px] shrink-0 select-none">
                      {isTeacherMode ? (
                        isSharedWithCurrent ? (
                          <>
                            <Share2
                              className="w-[22px] h-[22px] text-[#0F6E56]"
                              aria-label="Shared with student"
                            />
                            {isWatchedByCurrent && (
                              <CheckCircle2
                                className="w-[22px] h-[22px] text-[#1D9E75]"
                                aria-label="Listened"
                              />
                            )}
                            {hasScore && (
                              <span
                                aria-label={`Quiz score ${itemScore}/10`}
                                className={`text-[14px] font-medium rounded-[12px] py-[2px] px-[9px] leading-tight ${getScoreBadgeClasses(
                                  itemScore!
                                )}`}
                              >
                                {itemScore}/10
                              </span>
                            )}
                          </>
                        ) : null
                      ) : (
                        <>
                          {isWatchedByCurrent && (
                            <CheckCircle2
                              className="w-[22px] h-[22px] text-[#1D9E75]"
                              aria-label="Listened"
                            />
                          )}
                          {hasScore && (
                            <span
                              aria-label={`Quiz score ${itemScore}/10`}
                              className={`text-[14px] font-medium rounded-[12px] py-[2px] px-[9px] leading-tight ${getScoreBadgeClasses(
                                itemScore!
                              )}`}
                            >
                              Quiz {itemScore}/10
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            /* -----------------------------------------------------------------
               WIDE CONTAINERS (520px or more): 1.5x SCALED HORIZONTAL LAYOUT
               - Card: padding 15px, gap 18px, radius 24px, min-height 141px
               - Thumbnail: 198x111px (16:9), radius 15px, no overlay
               - Title: 22px, weight 700, line-height 1.4, line-clamp 2
               - Meta row: margin-top 12px, gap 12px
               - Type chip: height 36px, radius 18px, padding 0 14px, text 18px, icon 20px
               - Indicators: icons 26px, gap 9px; quiz score pill: text 17px, padding 2px 11px, radius 15px
               ----------------------------------------------------------------- */
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={handleCardClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardClick();
                  }
                }}
                className={`w-full bg-white rounded-[24px] p-[15px] min-h-[141px] flex flex-row items-center gap-[18px] border border-[#ECE6D8] shadow-xs cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56] ${
                  isTeacherMode && !isSharedWithCurrent ? 'opacity-80' : ''
                }`}
              >
                {/* Checkbox in bulk-select mode (Teacher mode only) */}
                {isTeacherMode && isSelectMode && (
                  <div
                    className="shrink-0 flex items-center justify-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isSelectedInBulk}
                      onChange={() => handleToggleSelectVideo(item.id)}
                      className="w-[24px] h-[24px] rounded accent-[#0F6E56] cursor-pointer"
                    />
                  </div>
                )}

                {/* THUMBNAIL: 198x111px (16:9), radius 15px, object-cover, loading="lazy", NO overlay, NO play button */}
                <div className="w-[198px] h-[111px] rounded-[15px] overflow-hidden select-none bg-gradient-to-br from-[#1F5A4E] to-[#3C8F7B] shrink-0 relative">
                  {thumbUrl && (
                    <img
                      src={thumbUrl}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {/* Main Column */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <h4
                    dir="auto"
                    className="text-[22px] font-bold text-[#1F2A27] line-clamp-2 leading-[1.4]"
                  >
                    {shortTitle(item.title)}
                  </h4>

                  {/* META ROW: margin-top 12px, gap 12px */}
                  <div className="mt-[12px] flex items-center gap-[12px]">
                    {/* Type chip: height 36px, radius 18px, padding 0 14px, text 18px, icon 20px */}
                    <span className="h-[36px] rounded-[18px] bg-[#F1EFE8] text-[#444441] text-[18px] px-[14px] font-medium inline-flex items-center gap-2 shrink-0 select-none">
                      <CategoryIcon className="w-[20px] h-[20px]" />
                      <span>{categoryLabel}</span>
                    </span>

                    {/* Indicators (share, listened): icons 26px, gap 9px; quiz score pill: text 17px, padding 2px 11px, radius 15px */}
                    <div className="ml-auto flex items-center gap-[9px] shrink-0 select-none">
                      {isTeacherMode ? (
                        isSharedWithCurrent ? (
                          <>
                            <Share2
                              className="w-[26px] h-[26px] text-[#0F6E56]"
                              aria-label="Shared with student"
                            />
                            {isWatchedByCurrent && (
                              <CheckCircle2
                                className="w-[26px] h-[26px] text-[#1D9E75]"
                                aria-label="Listened"
                              />
                            )}
                            {hasScore && (
                              <span
                                aria-label={`Quiz score ${itemScore}/10`}
                                className={`text-[17px] font-medium rounded-[15px] py-[2px] px-[11px] leading-tight ${getScoreBadgeClasses(
                                  itemScore!
                                )}`}
                              >
                                {itemScore}/10
                              </span>
                            )}
                          </>
                        ) : null
                      ) : (
                        <>
                          {isWatchedByCurrent && (
                            <CheckCircle2
                              className="w-[26px] h-[26px] text-[#1D9E75]"
                              aria-label="Listened"
                            />
                          )}
                          {hasScore && (
                            <span
                              aria-label={`Quiz score ${itemScore}/10`}
                              className={`text-[17px] font-medium rounded-[15px] py-[2px] px-[11px] leading-tight ${getScoreBadgeClasses(
                                itemScore!
                              )}`}
                            >
                              Quiz {itemScore}/10
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          BULK-ACTION BAR (Teacher Mode Only, when Bulk-Select is ON)
         ========================================================================= */}
      {isTeacherMode && isSelectMode && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-lg bg-[#1F2A27] text-white p-3 rounded-[20px] shadow-2xl border border-white/10 flex items-center justify-between gap-2.5 animate-slide-up">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13.5px] font-medium whitespace-nowrap">
              {selectedVideoIds.size} selected
            </span>
            {selectedVideoIds.size === 0 && filteredVideos.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllInFilter}
                className="text-[12.5px] text-[#9FE1CB] hover:underline cursor-pointer font-medium whitespace-nowrap"
              >
                Select all in this filter
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={selectedVideoIds.size === 0}
              onClick={() => handleBulkShareAction(true)}
              className="h-[36px] px-3 rounded-xl bg-[#1D9E75] hover:bg-[#168360] disabled:opacity-40 disabled:pointer-events-none text-white text-[12.5px] font-medium transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
            >
              <span>Share with {studentName}</span>
            </button>

            <button
              type="button"
              disabled={selectedVideoIds.size === 0}
              onClick={() => handleBulkShareAction(false)}
              className="h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:pointer-events-none text-white text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              <span>Unshare</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsSelectMode(false);
                setSelectedVideoIds(new Set());
              }}
              className="h-[36px] px-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              <span>Done</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          CONFIRM DELETE DIALOG (Centered, small modal)
         ========================================================================= */}
      {videoToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white rounded-[20px] p-5 w-full max-w-[340px] shadow-xl space-y-3.5 text-center animate-scale-up border border-[#E4DCC8]">
            <div className="w-11 h-11 rounded-full bg-red-50 text-[#D9383A] flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#1F2A27]">Delete video?</h3>
              <p className="text-[13px] text-gray-500 leading-snug mt-1" dir="auto">
                Are you sure you want to delete &ldquo;{videoToDelete.title}&rdquo; from the library?
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVideoToDelete(null)}
                className="flex-1 h-11 rounded-xl border border-gray-300 text-gray-700 font-medium text-[14px] hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDeleteVideo(videoToDelete.id);
                  setVideoToDelete(null);
                }}
                className="flex-1 h-11 rounded-xl bg-[#D9383A] hover:bg-[#B82B2D] text-white font-medium text-[14px] transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ADD / EDIT VIDEO MODAL
         ========================================================================= */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white rounded-[20px] border border-[#E4DCC8] p-5 sm:p-6 w-full max-w-md shadow-xl space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-[#E4DCC8]/60 pb-3">
              <h3 className="font-bold text-[16px] text-[#1F2A27]">
                {editingVideoId ? 'Edit video lesson' : 'Add video lesson'}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setIsModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVideo} className="space-y-3.5 text-[13px]">
              {/* Title */}
              <div>
                <label className="block font-medium text-[#1F2A27] mb-1">
                  Title (as in YouTube) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Stories of the Prophets: Prophet Ibrahim (AS)"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#D3CDBB] bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/40 text-[#1F2A27]"
                  dir="auto"
                />
              </div>

              {/* URL */}
              <div>
                <label className="block font-medium text-[#1F2A27] mb-1">Video URL *</label>
                <input
                  type="url"
                  required
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#D3CDBB] bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/40 text-[#1F2A27]"
                  dir="ltr"
                />
              </div>

              {/* Category selector */}
              <div>
                <label className="block font-medium text-[#1F2A27] mb-1.5">Category *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'Seerah', label: 'Seerah', Icon: ScrollText },
                      { id: 'Tafseer', label: 'Tafseer', Icon: BookOpen },
                      { id: 'Islamic Stories', label: 'Islamic Stories', Icon: Moon },
                      { id: 'Quran stories', label: 'Quran stories', Icon: Landmark },
                    ] as const
                  ).map((cat) => {
                    const isSelected = matchesCategory(formData.category, cat.id);
                    const IconComponent = cat.Icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, category: cat.id as VideoCategory })
                        }
                        className={`h-11 rounded-xl text-[12px] font-medium border transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 px-1.5 ${
                          isSelected
                            ? 'bg-[#0F6E56] text-white border-[#0F6E56] shadow-xs'
                            : 'bg-white border-[#D3CDBB] text-[#444441] hover:bg-[#F5EFE0]'
                        }`}
                      >
                        <IconComponent className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block font-medium text-[#1F2A27] mb-1">
                  Notes or instructions (optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Listen attentively and reflect on the lessons"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#D3CDBB] bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/40 resize-none text-[#1F2A27]"
                  dir="auto"
                />
              </div>

              {/* Share with current student toggle */}
              {student && (
                <div className="p-3 bg-[#F5EFE0] rounded-xl border border-[#E4DCC8] flex items-center justify-between">
                  <span className="font-medium text-[#1F2A27]" dir="auto">
                    Share with {studentName}
                  </span>
                  <input
                    type="checkbox"
                    checked={formData.shareWithCurrentStudent}
                    onChange={(e) =>
                      setFormData({ ...formData, shareWithCurrentStudent: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#0F6E56] cursor-pointer"
                  />
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4DCC8]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-11 px-4 rounded-xl border border-gray-300 text-gray-700 font-medium text-[14px] hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-11 px-5 rounded-xl bg-[#0F6E56] hover:bg-[#0A4E3D] text-white font-medium text-[14px] transition-colors cursor-pointer shadow-2xs"
                >
                  {editingVideoId ? 'Save changes' : 'Add video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          SETTINGS POPUP (Teacher Mode Only)
         ========================================================================= */}
      {isTeacherMode && popupVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Video settings"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleClosePopup();
            }
          }}
        >
          <div
            ref={popupRef}
            className="bg-[#F8F5EC] border border-[#E4DCC8] rounded-[20px] shadow-[0_10px_30px_rgba(0,0,0,0.25)] w-[calc(100%-32px)] max-w-[360px] max-h-[90dvh] flex flex-col overflow-hidden"
          >
            {/* 1. Header (Fixed) */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E4DCC8] bg-[#F8F5EC] shrink-0">
              <h3 className="text-[16px] font-medium text-[#0B5A46]">Video</h3>

              <div className="flex items-center gap-2">
                {saveStatus === 'saved' && (
                  <div className="h-[28px] px-2.5 rounded-full bg-[#E1F5EE] text-[#085041] text-[12px] font-medium flex items-center gap-1 shadow-2xs">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Saved</span>
                  </div>
                )}
                {saveStatus === 'saving' && (
                  <div className="h-[28px] px-2.5 rounded-full bg-[#FAEEDA] text-[#633806] text-[12px] font-medium flex items-center gap-1">
                    <span>Saving...</span>
                  </div>
                )}
                {saveStatus === 'error' && (
                  <div className="h-[28px] px-2.5 rounded-full bg-[#FCEBEB] text-[#791F1F] text-[12px] font-medium flex items-center gap-1">
                    <span>Not saved</span>
                    <button
                      type="button"
                      onClick={handleRetrySave}
                      className="underline font-bold ml-1 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* X button (36px+ with 44px hit area) */}
                <button
                  type="button"
                  aria-label="Close"
                  onClick={handleClosePopup}
                  className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-black/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Internal scrollable content */}
            <div className="overflow-y-auto p-4 space-y-3.5 flex-1 [scrollbar-width:thin]">
              {/* 2. Large thumbnail (16:9, height ~162px, radius 14px, no overlay) */}
              {(() => {
                const vId = getYouTubeId(popupVideo.url);
                const tUrl = vId ? `https://i.ytimg.com/vi/${vId}/mqdefault.jpg` : null;
                return (
                  <div className="w-full h-[162px] rounded-[14px] overflow-hidden select-none bg-gradient-to-br from-[#1F5A4E] to-[#3C8F7B] shrink-0 relative">
                    {tUrl && (
                      <img
                        src={tUrl}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                );
              })()}

              {/* Under thumbnail: full-width outlined button "Open video" (46px high, white, 1px #0F6E56 border, text #0B5A46, external-link icon) */}
              <button
                type="button"
                onClick={() => window.open(popupVideo.url, '_blank', 'noopener,noreferrer')}
                className="w-full h-[46px] rounded-xl bg-white border border-[#0F6E56] text-[#0B5A46] font-medium text-[14px] flex items-center justify-center gap-2 cursor-pointer hover:bg-[#E1F5EE]/40 transition-colors shadow-2xs active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
              >
                <ExternalLink className="w-4 h-4 text-[#0B5A46]" />
                <span>Open video</span>
              </button>

              {/* 3. Title field with FULL stored title (min-height 78px, radius 12px, white, 1px #D3CDBB border, dir="auto") */}
              <div>
                <label className="block text-[12px] text-gray-500 mb-1 font-medium">
                  Title
                </label>
                <textarea
                  rows={3}
                  dir="auto"
                  value={popupTitle}
                  onChange={(e) => handleTitleChangeInPopup(e.target.value)}
                  onBlur={handleTitleBlurInPopup}
                  placeholder="Video title"
                  className="w-full min-h-[78px] p-3 text-[14px] rounded-xl bg-white border border-[#D3CDBB] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/40 text-[#1F2A27] resize-none leading-snug"
                />
              </div>

              {/* 4. Type: custom dropdown listing existing video types with icons and check */}
              <div className="relative" ref={typeDropdownRef}>
                <label className="block text-[12px] text-gray-500 mb-1 font-medium">
                  Type
                </label>
                {(() => {
                  const currentCatInfo = getCategoryInfo(popupVideo.category);
                  const CurCatIcon = currentCatInfo.Icon;
                  return (
                    <>
                      <button
                        type="button"
                        aria-expanded={isTypeDropdownOpen}
                        onClick={() => setIsTypeDropdownOpen((prev) => !prev)}
                        className="w-full h-[46px] px-3.5 bg-white border border-[#D3CDBB] rounded-xl flex items-center justify-between text-[14px] text-[#1F2A27] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                      >
                        <div className="flex items-center gap-2">
                          <CurCatIcon className="w-4 h-4 text-[#0F6E56]" />
                          <span>{currentCatInfo.label}</span>
                        </div>
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      </button>

                      {isTypeDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 z-30 bg-white border border-[#D3CDBB] rounded-xl shadow-lg p-1 animate-fade-in">
                          {(
                            [
                              { id: 'Seerah', label: 'Seerah', Icon: ScrollText },
                              { id: 'Tafseer', label: 'Tafseer', Icon: BookOpen },
                              { id: 'Islamic Stories', label: 'Islamic Stories', Icon: Moon },
                              { id: 'Quran stories', label: 'Quran stories', Icon: Landmark },
                            ] as const
                          ).map((cat) => {
                            const isSelected = matchesCategory(popupVideo.category, cat.id);
                            const IconComp = cat.Icon;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleSelectCategoryInPopup(cat.id as VideoCategory)}
                                className="w-full h-[44px] px-3 rounded-lg flex items-center justify-between hover:bg-[#F5EFE0] transition-colors cursor-pointer text-left"
                              >
                                <div className="flex items-center gap-2.5">
                                  <IconComp className="w-4 h-4 text-[#0F6E56]" />
                                  <span className="text-[13.5px] font-medium text-[#1F2A27]">
                                    {cat.label}
                                  </span>
                                </div>
                                {isSelected && (
                                  <Check className="w-4 h-4 text-[#0F6E56] stroke-[2.5]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* 5. Link: read-only field shortened with ellipsis + Copy button (104px wide, 46px high, #0F6E56) */}
              <div>
                <label className="block text-[12px] text-gray-500 mb-1 font-medium">
                  Link
                </label>
                <div className="flex items-center gap-2">
                  <div className="h-[46px] flex-1 px-3 bg-white border border-[#D3CDBB] rounded-xl flex items-center min-w-0">
                    <span className="text-[13px] text-gray-500 truncate" dir="ltr">
                      {popupVideo.url}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUrlInPopup(popupVideo.url)}
                    className="w-[104px] h-[46px] bg-[#0F6E56] hover:bg-[#0A4E3D] text-white rounded-xl font-medium text-[13px] flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer active:scale-98 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                  >
                    {isCopiedInPopup ? (
                      <>
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 6. Section labelled "FOR <STUDENT NAME>" */}
              <div className="bg-white border border-[#E4DCC8] rounded-[14px] p-[2px_12px_12px]">
                <div className="py-2.5">
                  <span className="text-[12px] font-medium tracking-[0.06em] text-[#854F0B] uppercase">
                    FOR {studentName.toUpperCase()}
                  </span>
                </div>

                {/* Share with <student> row (52px high) */}
                {(() => {
                  const isSharedInPopup = Boolean(
                    currentStudentId && popupVideo.sharedStudentIds?.includes(currentStudentId)
                  );
                  return (
                    <div className="h-[52px] flex items-center justify-between border-t border-[#E8E2D0]">
                      <span className="text-[14px] font-medium text-[#1F2A27]" dir="auto">
                        Share with {studentName}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isSharedInPopup}
                        aria-label={`Share with ${studentName}`}
                        onClick={handleToggleShareInPopup}
                        style={{
                          backgroundColor: isSharedInPopup ? '#0F6E56' : '#C9C2AE',
                        }}
                        className="w-[48px] h-[28px] rounded-full p-[3px] transition-colors cursor-pointer relative inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                      >
                        <span
                          className={`w-[22px] h-[22px] rounded-full bg-white shadow-xs transition-transform transform ${
                            isSharedInPopup ? 'translate-x-[20px]' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })()}

                {/* Listened row (52px high) */}
                {(() => {
                  const isWatchedInPopup = Boolean(
                    currentStudentId && popupVideo.watchedByStudentIds?.includes(currentStudentId)
                  );
                  return (
                    <div className="h-[52px] flex items-center justify-between border-t border-[#E8E2D0]">
                      <span className="text-[14px] font-medium text-[#1F2A27]">
                        Listened
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isWatchedInPopup}
                        aria-label="Listened"
                        onClick={handleToggleWatchedInPopup}
                        style={{
                          backgroundColor: isWatchedInPopup ? '#0F6E56' : '#C9C2AE',
                        }}
                        className="w-[48px] h-[28px] rounded-full p-[3px] transition-colors cursor-pointer relative inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56]"
                      >
                        <span
                          className={`w-[22px] h-[22px] rounded-full bg-white shadow-xs transition-transform transform ${
                            isWatchedInPopup ? 'translate-x-[20px]' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })()}

                {/* Quiz score row */}
                {(() => {
                  const currentScore =
                    popupVideo.quizScores?.[currentStudentId] ?? (popupVideo.quizScore ?? null);
                  return (
                    <div className="border-t border-[#E8E2D0] pt-1">
                      <div className="h-[52px] flex items-center justify-between">
                        <span className="text-[14px] font-medium text-[#1F2A27]">
                          Quiz score
                        </span>
                        <div className="flex items-baseline gap-1">
                          {currentScore !== null && currentScore !== undefined ? (
                            <>
                              <span className="text-[22px] font-medium text-[#0F6E56] leading-none">
                                {currentScore}
                              </span>
                              <span className="text-[13px] font-normal text-[#0F6E56]/70">
                                / 10
                              </span>
                            </>
                          ) : (
                            <span className="text-[22px] font-medium text-[#0F6E56] leading-none">
                              —
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 10 buttons grid (5 cols x 2 rows, 44px high, radius 12px, border #D3CDBB) */}
                      <div className="grid grid-cols-5 gap-2 pt-1 pb-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                          const isSelected = currentScore === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => handleSelectQuizScoreInPopup(num)}
                              className={`h-[44px] rounded-xl text-[14px] transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E56] ${
                                isSelected
                                  ? 'bg-[#0F6E56] text-white font-bold shadow-xs'
                                  : 'bg-white border border-[#D3CDBB] text-[#1F2A27] hover:bg-[#F5EFE0] font-medium'
                              }`}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 7. Bottom: "Delete video" (44px high, red #A32D2D, trash icon, text button) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setVideoToDelete(popupVideo)}
                  className="w-full h-[44px] rounded-xl text-[#A32D2D] hover:bg-red-50 flex items-center justify-center gap-2 font-medium text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A32D2D]"
                >
                  <Trash2 className="w-4 h-4 text-[#A32D2D]" />
                  <span>Delete video</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
