import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import { useOptionalSettings } from '@/context/SettingsContext';

const emptySubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme(): 'light' | 'dark' {
  const settings = useOptionalSettings();
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const systemScheme = useRNColorScheme();

  if (!hasHydrated) {
    return 'light';
  }
  if (settings) {
    return settings.resolvedColorScheme;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}
