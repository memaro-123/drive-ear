import { Platform } from 'react-native';

export const colors = {
  paper: '#F4F1EA',
  surface: '#FBFAF6',
  ink: '#1C1B18',
  muted: '#5E5A52',
  faint: '#8E897F',
  rule: '#D9D4C8',
  accent: '#C8441B'
} as const;

export const fonts = {
  display: Platform.select({
    web: "'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
    default: undefined
  }),
  mono: Platform.select({
    web: "'IBM Plex Mono', ui-monospace, Menlo, monospace",
    default: Platform.OS === 'ios' ? 'Menlo' : 'monospace'
  })
};

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=IBM+Plex+Mono:wght@400;500&display=swap';

export function loadWebFonts() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_HREF;
  document.head.appendChild(link);
}
