export interface RecapPalette {
  id: string;
  ja: string;
  en: string;
  blue: string;
  cyan: string;
  cyanLight: string;
  cyanDeep: string;
}

export const RECAP_PALETTES: RecapPalette[] = [
  { id: 'eventernote', ja: 'イベノブルー', en: 'Eventernote Blue', blue: '#007AFF', cyan: '#49AFCD', cyanLight: '#5BC0DE', cyanDeep: '#2F96B4' },
  { id: 'crimson', ja: 'クリムゾン', en: 'Crimson', blue: '#B91C1C', cyan: '#FDA4AF', cyanLight: '#FECDD3', cyanDeep: '#991B1B' },
  { id: 'amber', ja: 'アンバー', en: 'Amber', blue: '#B45309', cyan: '#FCD34D', cyanLight: '#FDE68A', cyanDeep: '#92400E' },
  { id: 'emerald', ja: 'エメラルド', en: 'Emerald', blue: '#047857', cyan: '#6EE7B7', cyanLight: '#A7F3D0', cyanDeep: '#065F46' },
  { id: 'violet', ja: 'バイオレット', en: 'Violet', blue: '#6D28D9', cyan: '#C4B5FD', cyanLight: '#DDD6FE', cyanDeep: '#5B21B6' },
  { id: 'magenta', ja: 'マゼンタ', en: 'Magenta', blue: '#BE185D', cyan: '#F9A8D4', cyanLight: '#FBCFE8', cyanDeep: '#9D174D' },
  { id: 'teal', ja: 'ティール', en: 'Teal', blue: '#0F766E', cyan: '#5EEAD4', cyanLight: '#99F6E4', cyanDeep: '#115E59' },
  { id: 'indigo', ja: 'インディゴ', en: 'Indigo', blue: '#3730A3', cyan: '#A5B4FC', cyanLight: '#C7D2FE', cyanDeep: '#312E81' },
  { id: 'coral', ja: 'コーラル', en: 'Coral', blue: '#C2410C', cyan: '#FDBA74', cyanLight: '#FED7AA', cyanDeep: '#9A3412' },
  { id: 'forest', ja: 'フォレスト', en: 'Forest', blue: '#15803D', cyan: '#86EFAC', cyanLight: '#BBF7D0', cyanDeep: '#166534' },
  { id: 'cobalt', ja: 'コバルト', en: 'Cobalt', blue: '#1D4ED8', cyan: '#93C5FD', cyanLight: '#BFDBFE', cyanDeep: '#1E40AF' },
  { id: 'slate', ja: 'スレート', en: 'Slate', blue: '#334155', cyan: '#CBD5E1', cyanLight: '#E2E8F0', cyanDeep: '#1E293B' }
];

export const DEFAULT_PALETTE_ID = 'eventernote';
