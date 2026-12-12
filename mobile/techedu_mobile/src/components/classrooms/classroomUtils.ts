import AsyncStorage from '@react-native-async-storage/async-storage';

import { Palette } from '@/constants/theme';
import type { ClassroomItem } from '@/types/api';

const REMINDER_STORAGE_KEY = 'techedu_classroom_reminders_v1';

export type ClassroomStatusKey = 'UPCOMING' | 'LIVE' | 'ENDED' | 'CANCELLED';

export function getPlatformLabel(platform?: string): string {
  switch ((platform || '').toUpperCase()) {
    case 'GOOGLE_MEET':
      return 'Google Meet';
    case 'MS_TEAMS':
    case 'MICROSOFT_TEAMS':
      return 'Microsoft Teams';
    case 'ZOOM':
      return 'Zoom';
    case 'JITSI':
      return 'Jitsi Meet';
    default:
      return platform ? platform.replace(/_/g, ' ') : 'Google Meet';
  }
}

export function resolveClassroomStatus(cls: ClassroomItem): ClassroomStatusKey {
  const raw = (cls.status || '').toUpperCase();
  if (raw === 'CANCELLED' || raw === 'CANCELED') return 'CANCELLED';
  if (raw === 'ENDED') return 'ENDED';

  if (cls.startTime) {
    const startMs = new Date(cls.startTime).getTime();
    const endMs = cls.endTime ? new Date(cls.endTime).getTime() : NaN;
    const nowMs = Date.now();
    if (!Number.isNaN(endMs) && nowMs > endMs) return 'ENDED';
    if (!Number.isNaN(startMs)) {
      if (nowMs < startMs) return 'UPCOMING';
      return 'LIVE';
    }
  }

  if (raw === 'UPCOMING') return 'UPCOMING';
  return 'LIVE';
}

export function getClassroomStatusMeta(cls: ClassroomItem): {
  key: ClassroomStatusKey;
  label: string;
  tone: 'primary' | 'success' | 'danger' | 'neutral' | 'warning';
} {
  const key = resolveClassroomStatus(cls);
  switch (key) {
    case 'LIVE':
      return { key, label: 'Đang diễn ra', tone: 'primary' };
    case 'UPCOMING':
      return { key, label: 'Sắp diễn ra', tone: 'warning' };
    case 'CANCELLED':
      return { key, label: 'Đã hủy', tone: 'danger' };
    case 'ENDED':
    default:
      return { key, label: 'Đã kết thúc', tone: 'neutral' };
  }
}

export function getClassroomSubjectVisual(subject?: string, title?: string): {
  image: any;
  bg: string;
  accent: string;
} {
  const hay = `${subject || ''} ${title || ''}`.toLowerCase();
  if (hay.includes('word')) {
    return {
      image: require('@/assets/images/courses/word-icon.svg'),
      bg: '#EFF6FF',
      accent: '#2563EB',
    };
  }
  if (hay.includes('excel')) {
    return {
      image: require('@/assets/images/courses/excel-icon.svg'),
      bg: '#ECFDF5',
      accent: '#16A34A',
    };
  }
  if (hay.includes('powerpoint') || hay.includes('ppt')) {
    return {
      image: require('@/assets/images/courses/powerpoint-icon.svg'),
      bg: '#FFF7ED',
      accent: '#F97316',
    };
  }
  if (hay.includes('python') || hay.includes('java') || hay.includes('code') || hay.includes('lập trình')) {
    return {
      image: require('@/assets/images/courses/code-icon.svg'),
      bg: '#F5F3FF',
      accent: '#7C3AED',
    };
  }
  return {
    image: require('@/assets/images/courses/cntt-icon.svg'),
    bg: '#FFF7ED',
    accent: Palette.primary,
  };
}

export function formatScheduleInfo(cls: ClassroomItem): {
  dateLabel: string;
  timeLabel: string;
} {
  if (cls.startTime) {
    const start = new Date(cls.startTime);
    if (!Number.isNaN(start.getTime())) {
      const dd = String(start.getDate()).padStart(2, '0');
      const mm = String(start.getMonth() + 1).padStart(2, '0');
      const yyyy = start.getFullYear();
      const hh = String(start.getHours()).padStart(2, '0');
      const min = String(start.getMinutes()).padStart(2, '0');
      let timeStr = `${hh}:${min}`;

      if (cls.endTime) {
        const end = new Date(cls.endTime);
        if (!Number.isNaN(end.getTime())) {
          const eh = String(end.getHours()).padStart(2, '0');
          const em = String(end.getMinutes()).padStart(2, '0');
          timeStr = `${hh}:${min} - ${eh}:${em}`;
        }
      }
      return {
        dateLabel: `${dd}/${mm}/${yyyy}`,
        timeLabel: timeStr,
      };
    }
  }
  return {
    dateLabel: cls.scheduleText || 'Theo lịch giảng viên',
    timeLabel: '',
  };
}

export function findUpcomingClassroom(classrooms: ClassroomItem[]): ClassroomItem | null {
  const upcoming = classrooms
    .filter((c) => resolveClassroomStatus(c) === 'UPCOMING')
    .sort((a, b) => {
      const ta = a.startTime ? new Date(a.startTime).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.startTime ? new Date(b.startTime).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  if (upcoming.length > 0) return upcoming[0];

  const live = classrooms.find((c) => resolveClassroomStatus(c) === 'LIVE');
  return live ?? null;
}

export async function loadSavedReminders(): Promise<Record<number, boolean>> {
  try {
    const raw = await AsyncStorage.getItem(REMINDER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function toggleSavedReminder(classroomId: number): Promise<Record<number, boolean>> {
  const current = await loadSavedReminders();
  const next = { ...current, [classroomId]: !current[classroomId] };
  await AsyncStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
  return next;
}
