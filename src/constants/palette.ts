/**
 * Daylight Glass (light) and Night Glass (dark). Same keys in both; surfaces are translucent
 * "glass" over a soft color-wash background (see components/ui/Backdrop).
 */
export const light = {
  background: '#EEF2F8',
  backgroundElevated: 'rgba(255,255,255,0.86)', // inputs, inner tiles
  surface: 'rgba(255,255,255,0.66)', // glass cards
  surfaceAlt: 'rgba(255,255,255,0.78)',
  surfaceMuted: 'rgba(15,27,45,0.05)',
  border: 'rgba(255,255,255,0.92)',
  borderSoft: 'rgba(15,27,45,0.07)',
  textPrimary: '#0F1B2D',
  textSecondary: '#55637A',
  textMuted: '#8691A3',
  success: '#16A36A',
  warning: '#C77A12',
  danger: '#E0483B',
  info: '#3D62D9',
  primary: '#0F1B2D', // ink buttons
  onPrimary: '#FFFFFF',
  purple: '#7B5CE0',
  overlay: 'rgba(15,27,45,0.45)',
  tabBar: 'rgba(255,255,255,0.72)',
  shadow: '#0F1B2D',
} as const;

export const dark: { [K in keyof typeof light]: string } = {
  background: '#0B1222',
  backgroundElevated: 'rgba(255,255,255,0.09)',
  surface: 'rgba(255,255,255,0.065)',
  surfaceAlt: 'rgba(255,255,255,0.09)',
  surfaceMuted: 'rgba(255,255,255,0.05)',
  border: 'rgba(255,255,255,0.12)',
  borderSoft: 'rgba(255,255,255,0.07)',
  textPrimary: '#F2F5FA',
  textSecondary: '#A9B4C6',
  textMuted: '#7A869A',
  success: '#45D695',
  warning: '#FFB547',
  danger: '#FF6B6B',
  info: '#86A8FF',
  primary: '#F2F5FA', // light buttons on dark
  onPrimary: '#0F1B2D',
  purple: '#B49BFF',
  overlay: 'rgba(3,6,12,0.7)',
  tabBar: 'rgba(18,25,42,0.82)',
  shadow: '#000000',
};

export type ColorKey = keyof typeof light;
