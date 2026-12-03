import { Appearance, ColorValue, DynamicColorIOS, Platform } from 'react-native';
import { ColorKey, dark, light } from './palette';

export type Scheme = 'light' | 'dark';
export type AppearancePref = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'appearance-v1';

/** On iPhone colors follow the live appearance. Elsewhere the scheme is fixed when the app loads. */
function startScheme(): Scheme {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const pref = window.localStorage.getItem(APPEARANCE_KEY);
      if (pref === 'light' || pref === 'dark') return pref;
    } catch {
      // storage blocked
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}
export const fixedScheme = startScheme();

const dynamic = (lightValue: string, darkValue: string): ColorValue =>
  Platform.OS === 'ios' ? DynamicColorIOS({ light: lightValue, dark: darkValue }) : fixedScheme === 'dark' ? darkValue : lightValue;

export const colors = Object.fromEntries(
  (Object.keys(light) as ColorKey[]).map((key) => [key, dynamic(light[key], dark[key])]),
) as Record<ColorKey, ColorValue>;

function withAlpha(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const n = parseInt(full.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** A see-through version of a palette color (status tints, glows). */
export function tint(key: ColorKey, alpha: number): ColorValue {
  return dynamic(withAlpha(light[key], alpha), withAlpha(dark[key], alpha));
}

/** Plain string for the current scheme, for places that need a real string (charts, gradients). */
export function raw(key: ColorKey, scheme: Scheme = fixedScheme) {
  return (scheme === 'dark' ? dark : light)[key];
}

/** Current scheme as plain strings, for props that can't take a live iOS color (tab tints, gauges). */
export { usePalette } from './usePalette';
