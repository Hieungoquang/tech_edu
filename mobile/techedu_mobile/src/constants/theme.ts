import { Platform } from 'react-native';

/**
 * TechEdu Learning Hub — Soft Sky Blue & Slate Theme (Lexend Typography)
 * Soft Sky Blue: #4A9DEC / #2B84D8 / #7CC4FA / #E0EFFE / #F0F7FF
 */
export const Palette = {
  primary: '#2B84D8',
  primaryHover: '#1D6FB8',
  primaryDark: '#165996',
  primaryDeep: '#0F172A',
  primaryLight: '#7CC4FA',
  primarySky: '#4A9DEC',
  primarySoft: '#E0EFFE',
  primaryPale: '#F0F7FF',
  primaryBorder: '#BAE0FD',
  primaryBorderLight: '#E0EFFE',
  primarySoftDark: 'rgba(74, 157, 236, 0.22)',

  // Gradient stops
  gradientStart: '#0F172A',
  gradientMid: '#1E3A5F',
  gradientEnd: '#2B84D8',

  // Bento semantic tokens mapped to Soft Sky Blue + Deep Slate
  blue: '#1E3A5F',
  orange: '#4A9DEC',
  obsidian: '#0F172A',
  lime: '#BAE0FD',

  accent: '#4A9DEC',
  accentLight: '#E0EFFE',
  success: '#16A34A',
  successGreen: '#16A34A',
  successLight: '#ECFDF5',
  successPill: '#DCFCE7',
  successText: '#15803D',
  warning: '#F59E0B',
  warningDark: '#D97706',
  warningLight: '#FFFBEB',
  streakBg: '#E0EFFE',
  streakBorder: '#7CC4FA',
  streakText: '#165996',
  streakIcon: '#2B84D8',
  danger: '#EF4444',
  dangerLight: '#FEF2F2',
  dangerText: '#B91C1C',
} as const;

export const Colors = {
  light: {
    text: '#0F172A',
    ink: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#64748B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceSoft: '#F0F7FF',
    backgroundElement: '#F1F5F9',
    backgroundSelected: '#E0EFFE',
    border: '#E2E8F0',
    borderSubtle: '#F1F5F9',
    bannerBg: '#F0F7FF',
    bannerBorder: '#BAE0FD',
    bannerText: '#0F172A',
    bannerSub: '#165996',
    primary: Palette.primary,
    primarySoft: Palette.primarySoft,
    accent: Palette.accent,
    success: Palette.success,
    successSoft: Palette.successLight,
    warning: Palette.warningDark,
    warningSoft: Palette.warningLight,
    danger: Palette.danger,
    dangerSoft: Palette.dangerLight,
    tabBar: '#FFFFFF',
    sidebar: '#FFFFFF',
    skeleton: '#E2E8F0',
    cardShadow: 'rgba(15, 23, 42, 0.06)',
  },
  dark: {
    text: '#F8FAFC',
    ink: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    background: '#0B1120',
    surface: '#111827',
    surfaceSoft: '#17253B',
    backgroundElement: '#1E293B',
    backgroundSelected: '#27364F',
    border: '#1E293B',
    borderSubtle: '#172033',
    bannerBg: '#17253B',
    bannerBorder: '#1E3A5F',
    bannerText: '#F0F7FF',
    bannerSub: '#7CC4FA',
    primary: '#4A9DEC',
    primarySoft: Palette.primarySoftDark,
    accent: '#7CC4FA',
    success: '#34D399',
    successSoft: 'rgba(16, 185, 129, 0.18)',
    warning: '#FBBF24',
    warningSoft: 'rgba(245, 158, 11, 0.18)',
    danger: '#F87171',
    dangerSoft: 'rgba(239, 68, 68, 0.18)',
    tabBar: '#111827',
    sidebar: '#0F172A',
    skeleton: '#1E293B',
    cardShadow: 'rgba(0, 0, 0, 0.5)',
  },
} as const;

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export function getCourseVisual(category?: string) {
  const catLower = (category || '').toLowerCase();
  if (catLower.includes('word')) {
    return {
      gradient: ['#1E3A5F', '#2B84D8'] as const,
      bg: '#F0F7FF',
      border: '#BAE0FD',
      iconColor: '#1D6FB8',
      iconName: 'file-word' as const,
    };
  }
  if (catLower.includes('excel') || catLower.includes('data') || catLower.includes('sql')) {
    return {
      gradient: ['#15803D', '#16A34A'] as const,
      bg: '#ECFDF5',
      border: '#BBF7D0',
      iconColor: '#15803D',
      iconName: 'file-excel' as const,
    };
  }
  if (catLower.includes('powerpoint') || catLower.includes('ppt') || catLower.includes('design')) {
    return {
      gradient: ['#334155', '#475569'] as const,
      bg: '#F0F7FF',
      border: '#BAE0FD',
      iconColor: '#2B84D8',
      iconName: 'file-powerpoint' as const,
    };
  }
  return {
    gradient: ['#0F172A', '#2B84D8'] as const,
    bg: '#F0F7FF',
    border: '#BAE0FD',
    iconColor: '#1D6FB8',
    iconName: 'code' as const,
  };
}

/**
 * Bento Course Card Themes: Soft Sky Blue + Deep Slate
 */
export const BENTO_CARD_THEMES = [
  {
    bg: '#0F172A',
    pillBg: 'rgba(74, 157, 236, 0.22)',
    pillText: '#7CC4FA',
    titleColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.78)',
    trackBg: 'rgba(255, 255, 255, 0.18)',
    fillBg: '#4A9DEC',
    ctaBg: '#7CC4FA',
    ctaText: '#0F172A',
  },
  {
    bg: '#E0EFFE',
    pillBg: '#2B84D8',
    pillText: '#FFFFFF',
    titleColor: '#0F172A',
    mutedColor: '#334155',
    trackBg: 'rgba(43, 132, 216, 0.18)',
    fillBg: '#2B84D8',
    ctaBg: '#2B84D8',
    ctaText: '#FFFFFF',
  },
  {
    bg: '#1E3A5F',
    pillBg: 'rgba(224, 239, 254, 0.18)',
    pillText: '#E0EFFE',
    titleColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.78)',
    trackBg: 'rgba(255, 255, 255, 0.2)',
    fillBg: '#7CC4FA',
    ctaBg: '#E0EFFE',
    ctaText: '#0F172A',
  },
] as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'Lexend',
    serif: 'ui-serif',
    rounded: 'Lexend',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'Lexend',
    serif: 'serif',
    rounded: 'Lexend',
    mono: 'monospace',
  },
  web: {
    sans: '"Lexend", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif: 'Georgia, serif',
    rounded: '"Lexend", ui-rounded, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 32,
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 16,
  full: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 70 }) ?? 0;
export const MaxContentWidth = 1280;
