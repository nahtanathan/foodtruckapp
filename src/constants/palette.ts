/**
 * Permit Tracker brand palette: ink, paper and teal. Quiet surfaces keep evidence,
 * alerts and actions at the center of the experience.
 */
export const light = {
  background: '#F6F7F5',
  backgroundElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EFF4F1',
  surfaceMuted: '#EAF0ED',
  border: '#DCE4E1',
  borderSoft: '#E6EBE8',
  textPrimary: '#101F32',
  textSecondary: '#4B5D6A',
  textMuted: '#61717C',
  success: '#167045',
  warning: '#9A5808',
  danger: '#BC302F',
  info: '#08766C',
  primary: '#102438',
  onPrimary: '#FFFFFF',
  purple: '#6D50B0',
  overlay: 'rgba(16,36,56,0.48)',
  tabBar: '#FFFFFF',
  shadow: '#102438',
} as const;

export const dark: { [K in keyof typeof light]: string } = {
  background: '#101C28',
  backgroundElevated: '#233542',
  surface: '#192A37',
  surfaceAlt: '#223542',
  surfaceMuted: '#1C303B',
  border: '#334957',
  borderSoft: '#2B414F',
  textPrimary: '#F1F6F4',
  textSecondary: '#BCCBCB',
  textMuted: '#A4B6B9',
  success: '#68D6A5',
  warning: '#FFD18A',
  danger: '#FF9B91',
  info: '#67D7C6',
  primary: '#E5F5EF',
  onPrimary: '#102438',
  purple: '#C1AEF6',
  overlay: 'rgba(3,6,12,0.75)',
  tabBar: '#192A37',
  shadow: '#000000',
};

export type ColorKey = keyof typeof light;
