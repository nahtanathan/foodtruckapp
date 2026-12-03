import { DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';
import { dark, light } from '../constants/palette';

export function makeNavigationTheme(scheme: 'light' | 'dark'): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const p = scheme === 'dark' ? dark : light;
  return {
    ...base,
    colors: {
      ...base.colors,
      background: p.background,
      card: p.tabBar,
      primary: p.info,
      text: p.textPrimary,
      border: p.borderSoft,
      notification: p.danger,
    },
  };
}
