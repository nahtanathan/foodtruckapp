import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Platform } from 'react-native';
import { APPEARANCE_KEY, AppearancePref } from '../constants/colors';

function parse(value: string | null | undefined): AppearancePref {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export async function loadAppearance(): Promise<AppearancePref> {
  if (Platform.OS === 'web') {
    try {
      return parse(typeof window !== 'undefined' ? window.localStorage.getItem(APPEARANCE_KEY) : null);
    } catch {
      return 'system';
    }
  }
  return parse(await AsyncStorage.getItem(APPEARANCE_KEY).catch(() => null));
}

/** Applies the saved choice when the app starts (iPhone only; web reads it while loading). */
export async function applySavedAppearance() {
  if (Platform.OS === 'web') return;
  const pref = await loadAppearance();
  if (pref !== 'system') Appearance.setColorScheme(pref);
}

export async function setAppearance(pref: AppearancePref) {
  if (Platform.OS === 'web') {
    try {
      if (pref === 'system') window.localStorage.removeItem(APPEARANCE_KEY);
      else window.localStorage.setItem(APPEARANCE_KEY, pref);
    } catch {
      // storage blocked
    }
    window.location.reload();
    return;
  }
  if (pref === 'system') await AsyncStorage.removeItem(APPEARANCE_KEY);
  else await AsyncStorage.setItem(APPEARANCE_KEY, pref);
  Appearance.setColorScheme(pref === 'system' ? null : pref);
}
