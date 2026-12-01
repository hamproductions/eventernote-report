const applyPalette = (id) => {
  const p = PALETTES[id] ?? PALETTES.eventernote;
  Object.assign(C, p);
  const root = document.documentElement;
  root.style.setProperty('--recap-blue', p.blue);
  root.style.setProperty('--recap-cyan', p.cyan);
};
