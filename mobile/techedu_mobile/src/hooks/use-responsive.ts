import { useWindowDimensions } from 'react-native';

export interface ResponsiveInfo {
  width: number;
  height: number;
  isPhone: boolean;
  isTablet: boolean;
  isLargeTablet: boolean;
  isLandscape: boolean;
  /** True when content area (excluding sidebar) is wide enough for multi-column desktop/landscape layouts */
  isWideContent: boolean;
  /** Number of grid columns for cards (courses, exams, classrooms) */
  columns: 1 | 2 | 3;
  /** Number of stat cards per row */
  statColumns: 2 | 4;
  /** Recommended horizontal page padding */
  horizontalPadding: number;
  /** Sidebar width when in tablet mode */
  sidebarWidth: number;
}

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isLargeTablet = width >= 1024;
  const isPhone = !isTablet;

  // Account for the persistent left sidebar on tablet widths so cards & KPIs don't get cramped on rotation
  const contentWidth = isTablet ? width - 252 : width;
  const isWideContent = contentWidth >= 680;
  const columns: 1 | 2 | 3 = contentWidth >= 900 ? 3 : contentWidth >= 520 ? 2 : 1;
  const statColumns: 2 | 4 = isWideContent ? 4 : 2;
  const horizontalPadding = isLargeTablet ? 28 : isTablet ? 22 : 16;
  const sidebarWidth = 76;

  return {
    width,
    height,
    isPhone,
    isTablet,
    isLargeTablet,
    isLandscape,
    isWideContent,
    columns,
    statColumns,
    horizontalPadding,
    sidebarWidth,
  };
}
