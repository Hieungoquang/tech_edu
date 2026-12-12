import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Warm peach/orange layered wave & illustration background matching fe_web/public/images/auth-bg.svg
 */
export function AuthBackground({ children }: { children: React.ReactNode }) {
  const isDark = useColorScheme() === 'dark';

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={
          isDark
            ? ['#111111', '#1C1917', '#292524']
            : ['#FFFDF9', '#FFF5E8', '#FFE4C2']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Image
        source={require('@/assets/images/auth-bg.svg')}
        contentFit="cover"
        style={[
          StyleSheet.absoluteFill,
          isDark && { opacity: 0.18 },
        ]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
});
