export const COLORS = {
  bg: '#0F0F0F',
  card: '#1A1A1A',
  cardHighlight: '#252525',
  overlay: 'rgba(0, 0, 0, 0.85)',
  primary: '#CCFF00',
  primaryHover: '#B3E600',
  primaryText: '#000000',
  primaryGlow: 'rgba(204, 255, 0, 0.3)',
  secondary: '#00CCFF',
  secondaryGlow: 'rgba(0, 204, 255, 0.3)',
  success: '#CCFF00',
  warning: '#FFB800',
  danger: '#FF3B30',
  info: '#00CCFF',
  text: '#FFFFFF',
  textSecondary: '#A0A0A0',
  textTertiary: '#666666',
  border: '#333333',
  borderActive: '#CCFF00',
  borderSubtle: '#222222',
};

export const SPACING = {
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
};

export const RADIUS = {
  s: 4,
  m: 12,
  l: 16,
  xl: 24,
  round: 9999,
};

export const FONTS = {
  h1: { fontSize: 32, fontWeight: '900' as const, letterSpacing: -0.5 },
  h2: { fontSize: 24, fontWeight: '700' as const, letterSpacing: 0.5 },
  h3: { fontSize: 20, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  caption: { fontSize: 12, fontWeight: '500' as const },
  hudLarge: { fontSize: 64, fontWeight: '900' as const },
  hudMedium: { fontSize: 48, fontWeight: '900' as const },
  hudLabel: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 2, textTransform: 'uppercase' as const },
  button: { fontSize: 16, fontWeight: '700' as const, letterSpacing: 1, textTransform: 'uppercase' as const },
};
