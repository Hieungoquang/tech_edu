import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';
export type AppLanguage = 'vi' | 'en';
export type LessonFontSize = 14 | 16 | 18 | 20;
export type LessonLineHeight = 1.5 | 1.7 | 1.9;

export interface NotificationPrefs {
  classrooms: boolean;
  courses: boolean;
  exams: boolean;
  achievements: boolean;
  aiReview: boolean;
}

export interface ClippyPrefs {
  visible: boolean;
  autoGreet: boolean;
  lessonSuggestions: boolean;
}

const STORAGE_THEME_KEY = '@techedu_theme_mode';
const STORAGE_LANG_KEY = '@techedu_language';
const STORAGE_STUDY_KEY = '@techedu_study_prefs';
const STORAGE_CLIPPY_KEY = '@techedu_clippy_prefs';
const STORAGE_NOTIF_KEY = '@techedu_notif_prefs';

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  classrooms: true,
  courses: true,
  exams: true,
  achievements: true,
  aiReview: true,
};

const DEFAULT_CLIPPY_PREFS: ClippyPrefs = {
  visible: true,
  autoGreet: false,
  lessonSuggestions: true,
};

const TRANSLATIONS = {
  vi: {
    // Navigation
    navHome: 'Trang chủ',
    navCourses: 'Khóa học',
    navClassrooms: 'Lớp trực tuyến',
    navExams: 'Đánh giá',
    navProfile: 'Hồ sơ',
    navAchievements: 'Thành tích & Huy hiệu',
    navCertificates: 'Chứng chỉ của tôi',
    navAiTutor: 'Trợ lý AI Tutor',
    navLearningPath: 'Lộ trình học tập',
    navCompetencyProfile: 'Hồ sơ năng lực',
    navMistakes: 'Sổ tay lỗi sai',
    navNotifications: 'Thông báo',
    navSettings: 'Cài đặt',
    navLogout: 'Đăng xuất',
    groupLearning: 'HỌC TẬP',
    groupSupport: 'HỖ TRỢ & THÀNH TÍCH',
    groupSystem: 'HỆ THỐNG',
    back: 'Quay lại',

    // Profile screen
    profileTitle: 'Hồ sơ cá nhân',
    profileSubtitle: 'Quản lý thông tin tài khoản và theo dõi tổng quan hành trình học tập.',
    editProfile: 'Chỉnh sửa hồ sơ',
    roleStudent: 'Học viên',
    roleInstructor: 'Giảng viên',
    roleAdmin: 'Quản trị viên',
    studyOverview: 'Tổng quan học tập',
    accountManagement: 'Quản lý tài khoản',
    learningJourney: 'Hành trình học tập',

    // Settings screen
    settingsTitle: 'Cài đặt',
    settingsSubtitle: 'Tùy chỉnh giao diện, ngôn ngữ, trải nghiệm học tập và bảo mật tài khoản.',
    appearanceTitle: 'Giao diện hiển thị',
    appearanceSub: 'Chọn chế độ sáng, tối hoặc tự động theo thiết bị',
    themeSystem: 'Theo hệ thống',
    themeSystemDesc: 'Tự động đổi sáng/tối theo thiết bị',
    themeLight: 'Chế độ sáng',
    themeLightDesc: 'Nền sáng rõ nét, phù hợp ban ngày',
    themeDark: 'Chế độ tối',
    themeDarkDesc: 'Nền tối dịu mắt khi học ban đêm',

    languageTitle: 'Ngôn ngữ ứng dụng',
    languageSub: 'Áp dụng cho toàn bộ giao diện, menu và hộp thoại',
    langVi: 'Tiếng Việt',
    langViSub: 'Ngôn ngữ mặc định',
    langEn: 'English',
    langEnSub: 'English interface',

    notificationsTitle: 'Thông báo',
    notificationsSub: 'Tùy chỉnh các loại thông báo hiển thị trong ứng dụng',
    studyExpTitle: 'Trải nghiệm học tập',
    studyExpSub: 'Tùy chỉnh cỡ chữ, khoảng cách dòng và chế độ đọc bài giảng',
    clippyTitle: 'Trợ lý AI',
    clippySub: 'Tùy chỉnh hiển thị biểu tượng Clippy và gợi ý bài học',
    securityTitle: 'Tài khoản và bảo mật',
    securitySub: 'Đổi mật khẩu và kiểm tra phương thức đăng nhập',
    privacyTitle: 'Quyền riêng tư',
    privacySub: 'Chính sách, điều khoản và quyền truy cập trên thiết bị',

    serverTitle: 'Cấu hình Developer (LAN)',
    serverSub: 'Địa chỉ IP LAN của máy chạy Spring Boot (chỉ bật trong môi trường phát triển)',
    saveAndTest: 'Lưu & Kiểm tra',
    resetDefault: 'Mặc định',
    connected: 'Đã kết nối',
    connectionFailed: 'Lỗi kết nối',

    appInfoTitle: 'Thông tin ứng dụng',
    appInfoSub: 'Phiên bản ứng dụng, trạng thái kết nối và liên hệ hỗ trợ',
    appVersion: 'Phiên bản',
    appPlatform: 'Nền tảng',
    settingsMenuSub: 'Giao diện, ngôn ngữ, học tập & bảo mật',
  },
  en: {
    // Navigation
    navHome: 'Home',
    navCourses: 'Courses',
    navClassrooms: 'Online Classes',
    navExams: 'Assessments',
    navProfile: 'Profile',
    navAchievements: 'Achievements & Badges',
    navCertificates: 'My Certificates',
    navAiTutor: 'AI Tutor',
    navLearningPath: 'Learning Path',
    navCompetencyProfile: 'Competency Profile',
    navMistakes: 'Mistake Notebook',
    navNotifications: 'Notifications',
    navSettings: 'Settings',
    navLogout: 'Sign out',
    groupLearning: 'LEARNING',
    groupSupport: 'SUPPORT & ACHIEVEMENTS',
    groupSystem: 'SYSTEM',
    back: 'Back',

    // Profile screen
    profileTitle: 'Personal Profile',
    profileSubtitle: 'Manage your account details and track your overall learning progress.',
    editProfile: 'Edit Profile',
    roleStudent: 'Student',
    roleInstructor: 'Instructor',
    roleAdmin: 'Administrator',
    studyOverview: 'Learning Overview',
    accountManagement: 'Account Management',
    learningJourney: 'Learning Journey',

    // Settings screen
    settingsTitle: 'Settings',
    settingsSubtitle: 'Customize appearance, language, study experience, and account security.',
    appearanceTitle: 'Appearance',
    appearanceSub: 'Choose light, dark, or match your device setting',
    themeSystem: 'System Default',
    themeSystemDesc: 'Automatically follows device appearance',
    themeLight: 'Light Mode',
    themeLightDesc: 'Bright, crisp canvas for daytime study',
    themeDark: 'Dark Mode',
    themeDarkDesc: 'Low-glare dark canvas for night study',

    languageTitle: 'Language',
    languageSub: 'Applies across navigation, menus, and dialogs',
    langVi: 'Tiếng Việt',
    langViSub: 'Vietnamese',
    langEn: 'English',
    langEnSub: 'English interface',

    notificationsTitle: 'Notifications',
    notificationsSub: 'Customize in-app notification categories',
    studyExpTitle: 'Learning Experience',
    studyExpSub: 'Adjust lesson font size, line spacing, and focus reading mode',
    clippyTitle: 'AI Assistant',
    clippySub: 'Configure Clippy visibility and lesson suggestions',
    securityTitle: 'Account & Security',
    securitySub: 'Change password and review sign-in method',
    privacyTitle: 'Privacy',
    privacySub: 'Privacy policy, terms of use, and device permissions',

    serverTitle: 'Developer Config (LAN)',
    serverSub: 'Spring Boot LAN URL (available in Development builds only)',
    saveAndTest: 'Save & Test',
    resetDefault: 'Default',
    connected: 'Connected',
    connectionFailed: 'Connection failed',

    appInfoTitle: 'About App',
    appInfoSub: 'App version, connection status, and support links',
    appVersion: 'Version',
    appPlatform: 'Platform',
    settingsMenuSub: 'Appearance, language, study & security',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.vi;

interface SettingsContextValue {
  themeMode: ThemeMode;
  resolvedColorScheme: 'light' | 'dark';
  language: AppLanguage;
  lessonFontSize: LessonFontSize;
  lessonLineHeight: LessonLineHeight;
  focusReadingMode: boolean;
  clippyPrefs: ClippyPrefs;
  notificationPrefs: NotificationPrefs;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setStudyPrefs: (patch: {
    lessonFontSize?: LessonFontSize;
    lessonLineHeight?: LessonLineHeight;
    focusReadingMode?: boolean;
  }) => Promise<void>;
  resetStudyPrefs: () => Promise<void>;
  setClippyPrefs: (patch: Partial<ClippyPrefs>) => Promise<void>;
  setNotificationPrefs: (patch: Partial<NotificationPrefs>) => Promise<void>;
  t: (key: TranslationKey) => string;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [language, setLanguageState] = useState<AppLanguage>('vi');
  const [lessonFontSize, setLessonFontSize] = useState<LessonFontSize>(16);
  const [lessonLineHeight, setLessonLineHeight] = useState<LessonLineHeight>(1.7);
  const [focusReadingMode, setFocusReadingMode] = useState<boolean>(false);
  const [clippyPrefs, setClippyPrefsState] = useState<ClippyPrefs>(DEFAULT_CLIPPY_PREFS);
  const [notificationPrefs, setNotificationPrefsState] = useState<NotificationPrefs>(DEFAULT_NOTIF_PREFS);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_THEME_KEY),
      AsyncStorage.getItem(STORAGE_LANG_KEY),
      AsyncStorage.getItem(STORAGE_STUDY_KEY),
      AsyncStorage.getItem(STORAGE_CLIPPY_KEY),
      AsyncStorage.getItem(STORAGE_NOTIF_KEY),
    ])
      .then(([savedTheme, savedLang, savedStudy, savedClippy, savedNotif]) => {
        if (!mounted) return;
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
          setThemeModeState(savedTheme);
        }
        if (savedLang === 'vi' || savedLang === 'en') {
          setLanguageState(savedLang);
        }
        if (savedStudy) {
          try {
            const p = JSON.parse(savedStudy);
            if ([14, 16, 18, 20].includes(p.lessonFontSize)) setLessonFontSize(p.lessonFontSize);
            if ([1.5, 1.7, 1.9].includes(p.lessonLineHeight)) setLessonLineHeight(p.lessonLineHeight);
            if (typeof p.focusReadingMode === 'boolean') setFocusReadingMode(p.focusReadingMode);
          } catch {}
        }
        if (savedClippy) {
          try {
            setClippyPrefsState({ ...DEFAULT_CLIPPY_PREFS, ...JSON.parse(savedClippy) });
          } catch {}
        }
        if (savedNotif) {
          try {
            setNotificationPrefsState({ ...DEFAULT_NOTIF_PREFS, ...JSON.parse(savedNotif) });
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await AsyncStorage.setItem(STORAGE_THEME_KEY, mode);
  }, []);

  const setLanguage = useCallback(async (lang: AppLanguage) => {
    setLanguageState(lang);
    await AsyncStorage.setItem(STORAGE_LANG_KEY, lang);
  }, []);

  const setStudyPrefs = useCallback(
    async (patch: {
      lessonFontSize?: LessonFontSize;
      lessonLineHeight?: LessonLineHeight;
      focusReadingMode?: boolean;
    }) => {
      const next = {
        lessonFontSize: patch.lessonFontSize ?? lessonFontSize,
        lessonLineHeight: patch.lessonLineHeight ?? lessonLineHeight,
        focusReadingMode: patch.focusReadingMode ?? focusReadingMode,
      };
      setLessonFontSize(next.lessonFontSize);
      setLessonLineHeight(next.lessonLineHeight);
      setFocusReadingMode(next.focusReadingMode);
      await AsyncStorage.setItem(STORAGE_STUDY_KEY, JSON.stringify(next));
    },
    [lessonFontSize, lessonLineHeight, focusReadingMode]
  );

  const resetStudyPrefs = useCallback(async () => {
    setLessonFontSize(16);
    setLessonLineHeight(1.7);
    setFocusReadingMode(false);
    await AsyncStorage.removeItem(STORAGE_STUDY_KEY);
  }, []);

  const setClippyPrefs = useCallback(
    async (patch: Partial<ClippyPrefs>) => {
      const next = { ...clippyPrefs, ...patch };
      setClippyPrefsState(next);
      await AsyncStorage.setItem(STORAGE_CLIPPY_KEY, JSON.stringify(next));
    },
    [clippyPrefs]
  );

  const setNotificationPrefs = useCallback(
    async (patch: Partial<NotificationPrefs>) => {
      const next = { ...notificationPrefs, ...patch };
      setNotificationPrefsState(next);
      await AsyncStorage.setItem(STORAGE_NOTIF_KEY, JSON.stringify(next));
    },
    [notificationPrefs]
  );

  const resolvedColorScheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[language][key] ?? TRANSLATIONS.vi[key],
    [language]
  );

  return (
    <SettingsContext.Provider
      value={{
        themeMode,
        resolvedColorScheme,
        language,
        lessonFontSize,
        lessonLineHeight,
        focusReadingMode,
        clippyPrefs,
        notificationPrefs,
        setThemeMode,
        setLanguage,
        setStudyPrefs,
        resetStudyPrefs,
        setClippyPrefs,
        setNotificationPrefs,
        t,
      }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}

export function useOptionalSettings(): SettingsContextValue | null {
  return useContext(SettingsContext);
}
