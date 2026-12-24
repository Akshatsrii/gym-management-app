export const colors = {
  background: '#121417',
  card: '#1C2026',
  cardElevated: '#232830',
  border: '#2A303A',
  accent: '#C6F432',
  accentMuted: 'rgba(198, 244, 50, 0.14)',
  accentText: '#121417',
  text: '#FFFFFF',
  muted: '#9AA3AF',
  danger: '#FF5A5F',
  dangerMuted: 'rgba(255, 90, 95, 0.16)',
  warning: '#FFB020',
  warningMuted: 'rgba(255, 176, 32, 0.16)',
  mutedSurface: 'rgba(154, 163, 175, 0.14)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  title: {
    fontSize: 26,
    fontWeight: '700' as const,
    color: colors.text,
    letterSpacing: -0.4,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: colors.text,
    letterSpacing: -0.2,
  },
  subheading: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: colors.text,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    color: colors.text,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    color: colors.muted,
  },
  small: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: colors.muted,
  },
};

export const theme = {
  colors,
  spacing,
  radius,
  typography,
} as const;

export type Theme = typeof theme;
