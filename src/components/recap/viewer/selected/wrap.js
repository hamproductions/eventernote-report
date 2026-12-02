const NO_START = /^[、。，．・：；」』）】〉》〜～！？ー)]/u;
const inkContext = document.createElement('canvas').getContext('2d');

const inkMetrics = (text, size, font) => {
  const { family, weight } = FONTS[font];
  inkContext.font = `${weight} ${size}px ${family}`;
  const metrics = inkContext.measureText(String(text));
  return { ascent: metrics.actualBoundingBoxAscent, descent: metrics.actualBoundingBoxDescent };
};

const inkBlockCenter = (lines, size, step, font) => {
  const bounds = lines.map((line) => inkMetrics(line, size, font));
  const top = Math.min(...bounds.map(({ ascent }, i) => i * step - ascent));
  const bottom = Math.max(...bounds.map(({ descent }, i) => i * step + descent));
  return (top + bottom) / 2;
};

const inkBaselineOffset = (text, size, font) => {
  const { ascent, descent } = inkMetrics(text, size, font);
  return (ascent - descent) / 2;
};

const wrap = (s, size, width, f = 'ui') => {
  const lines = [''];
  const tokens = (String(s).match(/[\x21-\x7e]+\s*|./gu) ?? []).flatMap((token) => (measure(token.trimEnd(), size, f) > width ? [...token] : [token]));
  for (const token of tokens) {
    const line = lines.at(-1);
    if (line.trim() && measure(`${line}${token}`.trimEnd(), size, f) > width) {
      const ending = /[A-Za-z0-9][A-Za-z0-9'!?.-]*$/.exec(line)?.[0];
      const carry = NO_START.test(token) && line.length > 1 ? ending ?? [...line].at(-1) : '';
      lines[lines.length - 1] = carry ? line.slice(0, -carry.length).trimEnd() : line;
      lines.push(carry);
    }
    lines[lines.length - 1] += token;
  }
  return lines.map((line) => line.trim());
};

const block = (lines, x, y, size, step, o = {}) => lines.map((line, i) => txt(line, x, y + i * step, size, { f: 'ui', ...o })).join('');

const fit = (s, width, height, sizes, f = 'jp', leading = 1.2) => {
  for (const size of sizes) {
    const lines = wrap(s, size, width, f);
    const whole = (String(s).match(/[\x21-\x7e]+/g) ?? []).every((word) => measure(word, size, f) <= width);
    if (whole && lines.length * size * leading <= height && lines.every((line) => measure(line, size, f) <= width)) return { size, lines, step: size * leading };
  }
  const size = sizes.at(-1);
  const lines = wrap(s, size, width, f);
  const room = Math.max(1, Math.floor(height / (size * leading)));
  if (lines.length > room) {
    lines.length = room;
    let last = [...lines[room - 1]];
    while (last.length && measure(`${last.join('')}…`, size, f) > width) last = last.slice(0, -1);
    lines[room - 1] = `${last.join('')}…`;
  }
  return { size, lines, step: size * leading };
};

const fitted = (s, x, y, width, height, sizes, { middle, leading = 1.2, ...o } = {}) => {
  const { size, lines, step } = fit(s, width, height, sizes, o.f ?? 'jp', leading);
  const drop = middle ? Math.max(0, (height - lines.length * step) / 2) : 0;
  return block(lines, x, y + drop + size * 0.9, size, step, { f: 'jp', ...o });
};
