import { Platform } from 'react-native';

/**
 * TechEdu Learning Hub — Soft Orange & Jet Black Theme
 * Soft Orange: #FB923C / #FDBA74 / #FFEDD5 / #FFF7ED | Jet Black: #111111
 */
export const Palette = {
  primary: '#FB923C',
  primaryHover: '#F97316',
  primaryDark: '#EA580C',
  primaryDeep: '#111111',
  primaryLight: '#FDBA74',
  primarySky: '#FB923C',
  primarySoft: '#FFEDD5',
  primaryPale: '#FFF7ED',
  primaryBorder: '#FED7AA',
  primaryBorderLight: '#FFEDD5',
  primarySoftDark: 'rgba(251, 146, 60, 0.22)',

  // Gradient stops
  gradientStart: '#111111',
  gradientMid: '#292524',
  gradientEnd: '#EA580C',

  // Bento semantic tokens mapped to Soft Orange + Black
  blue: '#111111',
  orange: '#FB923C',
  obsidian: '#111111',
  lime: '#FED7AA',

  accent: '#FB923C',
  accentLight: '#FFEDD5',
  success: '#16A34A',
  successGreen: '#16A34A',
  successLight: '#ECFDF5',
  successPill: '#DCFCE7',
  successText: '#15803D',
  warning: '#F97316',
  warningDark: '#EA580C',
  warningLight: '#FFF7ED',
  streakBg: '#FFEDD5',
  streakBorder: '#FDBA74',
  streakText: '#C2410C',
  streakIcon: '#F97316',
  danger: '#EF4444',
  dangerLight: '#FEF2F2',
  dangerText: '#B91C1C',
} as const;

export const Colors = {
  light: {
    text: '#111111',
    ink: '#111111',
    textSecondary: '#3F3F46',
    textMuted: '#71717A',
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceSoft: '#FFF7ED',
    backgroundElement: '#F4F4F5',
    backgroundSelected: '#E4E4E7',
    border: '#E4E4E7',
    borderSubtle: '#F4F4F5',
    bannerBg: '#FFF7ED',
    bannerBorder: '#FED7AA',
    bannerText: '#111111',
    bannerSub: '#C2410C',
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
    skeleton: '#E4E4E7',
    cardShadow: 'rgba(17, 17, 17, 0.06)',
  },
  dark: {
    text: '#FAFAFA',
    ink: '#FFFFFF',
    textSecondary: '#D4D4D8',
    textMuted: '#A1A1AA',
    background: '#0A0A0A',
    surface: '#141414',
    surfaceSoft: '#1C1917',
    backgroundElement: '#1F1F23',
    backgroundSelected: '#27272A',
    border: '#27272A',
    borderSubtle: '#1C1C1F',
    bannerBg: '#1C1917',
    bannerBorder: '#3F2E21',
    bannerText: '#FFF7ED',
    bannerSub: '#FDBA74',
    primary: '#FB923C',
    primarySoft: Palette.primarySoftDark,
    accent: '#FDBA74',
    success: '#34D399',
    successSoft: 'rgba(16, 185, 129, 0.18)',
    warning: '#FDBA74',
    warningSoft: 'rgba(251, 146, 60, 0.18)',
    danger: '#F87171',
    dangerSoft: 'rgba(239, 68, 68, 0.18)',
    tabBar: '#141414',
    sidebar: '#111111',
    skeleton: '#27272A',
    cardShadow: 'rgba(0, 0, 0, 0.5)',
  },
} as const;

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export function getCourseVisual(category?: string) {
  const catLower = (category || '').toLowerCase();
  if (catLower.includes('word')) {
    return {
      gradient: ['#111111', '#292524'] as const,
      bg: '#FFF7ED',
      border: '#FED7AA',
      iconColor: '#111111',
      iconName: 'file-word' as const,
    };
  }
  if (catLower.includes('excel') || catLower.includes('data') || catLower.includes('sql')) {
    return {
      gradient: ['#FB923C', '#F97316'] as const,
      bg: '#FFF7ED',
      border: '#FED7AA',
      iconColor: '#EA580C',
      iconName: 'file-excel' as const,
    };
  }
  if (catLower.includes('powerpoint') || catLower.includes('ppt') || catLower.includes('design')) {
    return {
      gradient: ['#1C1917', '#44403C'] as const,
      bg: '#FFEDD5',
      border: '#FDBA74',
      iconColor: '#C2410C',
      iconName: 'file-powerpoint' as const,
    };
  }
  return {
    gradient: ['#111111', '#EA580C'] as const,
    bg: '#FFF7ED',
    border: '#FED7AA',
    iconColor: '#111111',
    iconName: 'code' as const,
  };
}

/**
 * Bento Course Card Themes: Jet Black + Soft Orange + Warm Charcoal
 */
export const BENTO_CARD_THEMES = [
  {
    bg: '#111111',
    pillBg: 'rgba(251, 146, 60, 0.22)',
    pillText: '#FDBA74',
    titleColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.78)',
    trackBg: 'rgba(255, 255, 255, 0.18)',
    fillBg: '#FB923C',
    ctaBg: '#FDBA74',
    ctaText: '#111111',
  },
  {
    bg: '#FB923C',
    pillBg: '#111111',
    pillText: '#FFFFFF',
    titleColor: '#111111',
    mutedColor: 'rgba(17, 17, 17, 0.78)',
    trackBg: 'rgba(17, 17, 17, 0.16)',
    fillBg: '#111111',
    ctaBg: '#111111',
    ctaText: '#FFFFFF',
  },
  {
    bg: '#292524',
    pillBg: 'rgba(255, 237, 213, 0.16)',
    pillText: '#FFEDD5',
    titleColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.75)',
    trackBg: 'rgba(255, 255, 255, 0.2)',
    fillBg: '#FDBA74',
    ctaBg: '#FFEDD5',
    ctaText: '#111111',
  },
] as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: '"Be Vietnam Pro", "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif: 'Georgia, serif',
    rounded: '"Be Vietnam Pro", ui-rounded, sans-serif',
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
