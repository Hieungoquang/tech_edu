import { useColorScheme as useRNColorScheme } from 'react-native';

import { useOptionalSettings } from '@/context/SettingsContext';

export function useColorScheme(): 'light' | 'dark' {
  const settings = useOptionalSettings();
  const systemScheme = useRNColorScheme();
  if (settings) {
    return settings.resolvedColorScheme;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}
