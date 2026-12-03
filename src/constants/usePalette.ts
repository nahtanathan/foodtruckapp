import { useColorScheme } from 'react-native';
import { Platform } from 'react-native';
import { dark, light } from './palette';
import { fixedScheme } from './colors';

export function usePalette() {
  const system = useColorScheme();
  const scheme = Platform.OS === 'ios' ? (system === 'dark' ? 'dark' : 'light') : fixedScheme;
  return { scheme, ...(scheme === 'dark' ? dark : light) } as const;
}
