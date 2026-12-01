const PAGES = [];
let TOTAL = 0;
const refreshPages = () => {
  const active = TIMELINE.pages.filter((page) => !page.optional || FACTS[page.id]);
  PAGES.splice(0, PAGES.length, ...active.map((page, index) => ({
    ...page,
    index,
    duration: page.beats * TIMELINE.beat,
    start: active.slice(0, index).reduce((sum, p) => sum + p.beats * TIMELINE.beat, 0)
  })));
  TOTAL = PAGES.at(-1).start + PAGES.at(-1).duration;
  window.duration = TOTAL;
  window.pages = PAGES.map(({ id, start, duration }) => ({ id, start, duration }));
};
refreshPages();

const sceneFor = (page) => {
  const need = page.id === 'places' ? 'places' : NEEDS[page.id];
  return need && !FACTS[need] ? MOMENT : SCENES[page.id];
};
const pageAt = (seconds) => PAGES.findLast((page) => seconds >= page.start - 1e-6) ?? PAGES[0];
const beatsAt = (local) => (local - TIMELINE.offset) / TIMELINE.beat;
const timeAt = (beat) => TIMELINE.offset + beat * TIMELINE.beat;
const spread = (range, count, i) => (range.length < 2 || count < 2 ? range[0] : range[0] + ((range[1] - range[0]) * i) / (count - 1));

const cuesFor = (page) => {
  const m = page.marks;
  const ticks = page.id === 'day' && FACTS.peak ? FACTS.peak.strips - 1 : page.id === 'streak' && FACTS.streak ? Math.min(FACTS.streak.days, 12) : page.id === 'busiestWeek' ? 7 : page.id === 'month' ? 12 : 0;
  const events = Array.from({ length: ticks }, (_, i) => ['item', spread(m.items, ticks, i)]);
  for (const at of new Set(m.stops ?? [])) if (at !== m.land) events.push(['stop', at]);
  if (m.shut !== undefined) events.push(['shut', m.shut], ...m.kuin.map((at, i) => [`kuin${i}`, at]));
  if (m.land !== undefined) events.push([page.landSound ?? 'land', m.land]);
  return events.flatMap(([kind, beat]) => TIMELINE.sounds[kind].map((sound) => ({
    ...sound,
    kind,
    start: Math.max(0, timeAt(beat + (sound.late ?? 0)) - sound.align / (sound.rate ?? 1))
  }))).sort((a, b) => a.start - b.start);
};

const silenceFor = (page) => (page.marks.shut === undefined ? null : { from: timeAt(page.marks.shut), to: timeAt(page.marks.land) });

const renderPage = (index, local, o) => {
  const page = PAGES[index];
  const b = beatsAt(local);
  const m = page.marks;
  const exit = page.wait ? 0 : easeIn(seg(b, page.beats - 1, page.beats - 0.45));
  let scene = sceneFor(page).draw(b, o.locale, { m, style: o.style, exit, slot: page.id, artistMetric: o.artistMetric, attendance: o.attendance, height: o.height });
  if (INLINE_TOP[page.id] !== undefined && sceneFor(page) !== MOMENT) scene = `<defs><clipPath id="inline-hero"><rect width="360" height="${INLINE_TOP[page.id]}"/></clipPath></defs><g clip-path="url(#inline-hero)">${scene}</g>`;
  const progress = clamp(local / page.duration);
  return field(C.ink) + scene + chrome(index, progress, o.locale, o.muted);
};

const describePage = (index, locale, style, artistMetric, attendance) => sceneFor(PAGES[index]).say(locale, style, PAGES[index].id, artistMetric, attendance);
