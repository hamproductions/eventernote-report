const PALETTES = {
  eventernote: { blue: '#007AFF', cyan: '#49AFCD', cyanLight: '#5BC0DE', cyanDeep: '#2F96B4' },
  crimson: { blue: '#B91C1C', cyan: '#FDA4AF', cyanLight: '#FECDD3', cyanDeep: '#991B1B' },
  amber: { blue: '#B45309', cyan: '#FCD34D', cyanLight: '#FDE68A', cyanDeep: '#92400E' },
  emerald: { blue: '#047857', cyan: '#6EE7B7', cyanLight: '#A7F3D0', cyanDeep: '#065F46' },
  violet: { blue: '#6D28D9', cyan: '#C4B5FD', cyanLight: '#DDD6FE', cyanDeep: '#5B21B6' },
  magenta: { blue: '#BE185D', cyan: '#F9A8D4', cyanLight: '#FBCFE8', cyanDeep: '#9D174D' },
  teal: { blue: '#0F766E', cyan: '#5EEAD4', cyanLight: '#99F6E4', cyanDeep: '#115E59' },
  indigo: { blue: '#3730A3', cyan: '#A5B4FC', cyanLight: '#C7D2FE', cyanDeep: '#312E81' },
  coral: { blue: '#C2410C', cyan: '#FDBA74', cyanLight: '#FED7AA', cyanDeep: '#9A3412' },
  forest: { blue: '#15803D', cyan: '#86EFAC', cyanLight: '#BBF7D0', cyanDeep: '#166534' },
  cobalt: { blue: '#1D4ED8', cyan: '#93C5FD', cyanLight: '#BFDBFE', cyanDeep: '#1E40AF' },
  slate: { blue: '#334155', cyan: '#CBD5E1', cyanLight: '#E2E8F0', cyanDeep: '#1E293B' }
};

const applyPalette = (id) => {
  const p = PALETTES[id] ?? PALETTES.eventernote;
  Object.assign(C, p);
  const root = document.documentElement;
  root.style.setProperty('--recap-blue', p.blue);
  root.style.setProperty('--recap-cyan', p.cyan);
};
