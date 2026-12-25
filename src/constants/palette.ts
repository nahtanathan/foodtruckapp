/**
 * Permit Tracker brand palette: ink, paper and cobalt. Quiet surfaces keep evidence,
 * alerts and actions at the center of the experience.
 */
export const light = {
  background: '#F5F7FB',
  backgroundElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2FB',
  surfaceMuted: '#E8EDF9',
  border: '#DCE3EE',
  borderSoft: '#E5EAF2',
  textPrimary: '#101F32',
  textSecondary: '#4B5A70',
  textMuted: '#606F84',
  success: '#167045',
  warning: '#9A5808',
  danger: '#BC302F',
  info: '#2044C5',
  primary: '#153BE6',
  onPrimary: '#FFFFFF',
  purple: '#6D50B0',
  overlay: 'rgba(16,36,56,0.48)',
  tabBar: '#FFFFFF',
  shadow: '#102438',
} as const;

export const dark: { [K in keyof typeof light]: string } = {
  background: '#101B2C',
  backgroundElevated: '#23334B',
  surface: '#19283D',
  surfaceAlt: '#22344B',
  surfaceMuted: '#1F3046',
  border: '#354A62',
  borderSoft: '#2E4059',
  textPrimary: '#F1F5FB',
  textSecondary: '#BAC8DA',
  textMuted: '#A3B2C7',
  success: '#68D6A5',
  warning: '#FFD18A',
  danger: '#FF9B91',
  info: '#9CB6FF',
  primary: '#C7D4FF',
  onPrimary: '#102438',
  purple: '#C1AEF6',
  overlay: 'rgba(3,6,12,0.75)',
  tabBar: '#19283D',
  shadow: '#000000',
};

export type ColorKey = keyof typeof light;
