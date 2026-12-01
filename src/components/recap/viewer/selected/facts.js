const isWorkday = (iso) => {
  const day = new Date(iso).getUTCDay();
  const md = iso.slice(5);
  return day > 0 && day < 6 && !HOLIDAYS.dates.includes(iso) && md < '12-29' && md > '01-03';
};
const DAY = 86400000;
const tidy = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const groupBy = (rows, key) => rows.reduce((map, row) => map.set(key(row), [...(map.get(key(row)) ?? []), row]), new Map());
const datesOf = (rows) => [...new Set(rows.map((e) => e.date))].sort();
const spaced = (rows, n) => (rows.length <= n ? rows : Array.from({ length: n }, (_, i) => rows[Math.floor((i * rows.length) / n)]));

const sharedStart = (titles) => {
  if (titles.length < 2) return '';
  let end = 0;
  while (end < titles[0].length && titles.every((title) => title[end] === titles[0][end])) end++;
  while (end > 0 && titles.some((title) => /[A-Za-z0-9]/.test(title[end - 1]) && /[A-Za-z0-9]/.test(title[end] ?? ''))) end--;
  return titles[0].slice(0, end);
};
const labelOf = (prefix) => {
  const label = prefix.replace(/(＜?\s*(Day|DAY|day)\.?|[（(＜【「『])\s*$/, '').replace(/^[「『【\s]+|[「『【」』】\s:：・-]+$/g, '').replace(/^([^『「]*)』/, '$1');
  return label.length >= 6 ? label : '';
};

const normalizeLog = ({ handle = '', year, events = [], favorites = [] }) => {
  const rows = [...new Map(events.map((e) => [String(e.id), e])).values()]
    .filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date ?? '') && e.date.startsWith(`${year}-`))
    .map((e) => {
      const name = tidy(e.venue);
      const known = name && !name.startsWith('!_');
      return { id: String(e.id), date: e.date, title: tidy(e.name), venue: known ? name : '', venueId: known ? String(e.venueId || name) : '', actors: (e.actors ?? []).filter((a) => tidy(a.name)).map((a) => ({ id: String(a.id ?? a.name), name: tidy(a.name) })) };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { handle, year: String(year), rows, favorites: new Set(favorites.map((f) => String(f.id ?? f))) };
};

const deriveFacts = (log) => {
  const { handle, year, rows, favorites } = normalizeLog(log);
  const records = { intro: rows.map((e) => e.id) };
  const allDates = datesOf(rows);
  const facts = { handle, year, events: rows.length, dates: allDates.length, favoritesOnly: Boolean(log.favoritesOnly), favorites: [...favorites], records };
  if (!rows.length) return facts;
  if (Array.isArray(log.favorites)) {
    let withFav = 0;
    let withoutFav = 0;
    let unknown = 0;
    for (const e of rows) {
      if (!e.actors.length) unknown += 1;
      else if (e.actors.some((a) => favorites.has(a.name) || favorites.has(a.id))) withFav += 1;
      else withoutFav += 1;
    }
    facts.favSplit = { withFav, withoutFav, unknown, total: rows.length };
  }
  const ids = (list) => list.map((e) => e.id);
  const days = groupBy(rows, (e) => e.date);
  const monthsCount = Array(12).fill(0);
  const dayCounts = {};
  let maxDay = 1;
  for (const e of rows) {
    monthsCount[Number(e.date.slice(5, 7)) - 1] += 1;
    dayCounts[e.date] = (dayCounts[e.date] ?? 0) + 1;
    if (dayCounts[e.date] > maxDay) maxDay = dayCounts[e.date];
  }
  facts.heatmap = { months: monthsCount, days: dayCounts, maxDay };
  const prevRaw = Array.isArray(log.previousEvents) ? log.previousEvents : [];
  const prevYear = String(Number(year) - 1);
  const prevRows = normalizeLog({ handle, year: prevYear, events: prevRaw }).rows;
  const cutoff = typeof log.comparisonCutoff === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(log.comparisonCutoff) ? log.comparisonCutoff : '';
  if (Array.isArray(log.previousEvents)) {
    const prevDates = datesOf(prevRows).length;
    facts.compare = { prevYear, prevEvents: prevRows.length, prevDates, deltaEvents: rows.length - prevRows.length, deltaDates: allDates.length - prevDates, cutoff };
  }
  const credits = new Map();
  for (const event of rows) for (const actor of new Map(event.actors.map((a) => [a.id, a])).values()) {
    if (!credits.has(actor.id)) credits.set(actor.id, { ...actor, rows: [] });
    credits.get(actor.id).rows.push(event);
  }
  const artists = [...credits.values()].map((a) => ({ ...a, events: a.rows.length, dates: datesOf(a.rows) }))
    .sort((a, b) => b.events - a.events || b.dates.length - a.dates.length || order(a.id, b.id));
  const brief = (a) => ({ name: a.name, events: a.events, dates: a.dates, months: Array.from({ length: 12 }, (_, i) => a.rows.filter(e => Number(e.date.slice(5, 7)) === i + 1).length) });
  facts.artistRanking = artists.map(brief);
  const common = (list) => artists.find((a) => list.every((e) => e.actors.some((x) => x.id === a.id)))?.name ?? '';

  const short = rows.filter((e) => e.title.length <= 40);
  if (short.length >= 6) facts.titles = spaced(short, 12).map((e) => e.title);

  if (artists[0]?.events > 1) {
    const sole = artists[0].events > (artists[1]?.events ?? 0);
    facts.artist = { ...brief(artists[0]), sole };
    if (sole && artists[1]?.events > (artists[2]?.events ?? 0)) facts.runner = brief(artists[1]);
    records.artist = ids(artists[0].rows);
  }

  const busy = [...days.values()]
    .filter((list) => list.length > 1)
    .sort((a, b) => b.length - a.length || Number(Boolean(common(b))) - Number(Boolean(common(a))) || a[0].date.localeCompare(b[0].date));
  if (busy.length) {
    const list = busy[0];
    const prefix = sharedStart(list.map((e) => e.title));
    const label = list.every((e) => e.title === list[0].title) ? list[0].title : labelOf(prefix).replace(/[第回部]$/, '').trim();
    const suffixes = label ? list.slice(0, 6).map((e) => {
      const rest = tidy(e.title.slice(prefix.length)).replace(/^[\s\-:：・/]+/, '');
      return rest.length >= 2 ? rest : e.title;
    }) : list.slice(0, 6).map((e) => e.title);
    facts.peak = {
      date: list[0].date, count: list.length, performer: common(list), title: label,
      place: list.every((e) => e.venueId && e.venueId === list[0].venueId) ? list[0].venue : '',
      strips: Math.min(6, list.length), more: Math.max(0, list.length - 6),
      labels: list.slice(0, 6).map((e) => e.title),
      suffixes
    };
    records.day = ids(list);
  }
  facts.multiEventDays = busy.length;

  const hops = [...days.values()].map((list) => [...groupBy(list.filter((e) => e.venueId), (e) => e.venueId).values()])
    .filter((places) => places.length > 1)
    .map((places) => {
      const sorted = [...places].sort((a, b) => b.length - a.length || order(a[0].venueId, b[0].venueId) || order(a[0].venue, b[0].venue));
      return { date: places[0][0].date, total: places.length, pair: sorted.slice(0, 2), rows: places.flat() };
    })
    .sort((x, y) => y.total - x.total || x.date.localeCompare(y.date));
  if (hops.length) {
    const show = ({ date, total, pair }) => ({ date, total, more: total - pair.length, places: pair.map((list) => ({ name: list[0].venue, title: list[0].title, more: list.length - 1 })) });
    facts.rooms = show(hops[0]);
    records.multi = ids(hops[0].rows);
    if (hops.length > 1) {
      const shown = hops.slice(1, 5).sort((x, y) => x.date.localeCompare(y.date)).map(show);
      facts.hops = { total: hops.length, shown, more: Math.max(0, hops.length - 1 - shown.length) };
      records.weekend = ids(hops.flatMap((h) => h.rows));
    }
  }

  const weekendMap = new Map();
  for (const e of rows) {
    const dow = new Date(`${e.date}T00:00:00Z`).getUTCDay();
    if (dow === 6 || dow === 0) {
      const sat = dow === 6 ? e.date : addDays(e.date, -1);
      if (!weekendMap.has(sat)) weekendMap.set(sat, []);
      weekendMap.get(sat).push(e);
    }
  }
  const weekends = [...weekendMap.entries()].filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length || datesOf(b[1]).length - datesOf(a[1]).length || a[0].localeCompare(b[0]));
  if (weekends.length) {
    const [sat, list] = weekends[0];
    const picked = datesOf(list).flatMap((date) => spaced(list.filter((e) => e.date === date), 2));
    facts.busiestWeekend = {
      sat, sun: addDays(sat, 1), count: list.length, sole: list.length > (weekends[1]?.[1].length ?? 0),
      strips: picked.map((e) => ({ date: e.date, title: e.title })), more: Math.max(0, list.length - picked.length)
    };
    records.busiestWeekend = ids(list);
  }

  const weekCounts = [...days.keys()].map((start) => rows.filter((e) => e.date >= start && e.date < addDays(start, 7)))
    .filter((list) => list.length > 1)
    .sort((a, b) => b.length - a.length || datesOf(b).length - datesOf(a).length || a[0].date.localeCompare(b[0].date));
  if (weekCounts.length) {
    const list = weekCounts[0];
    const picked = spaced(list, 5);
    facts.busiestWeek = {
      dates: [list[0].date, addDays(list[0].date, 6)], count: list.length, sole: list.length > (weekCounts[1]?.length ?? 0),
      strips: picked.map((e) => ({ date: e.date, title: e.title })), more: Math.max(0, list.length - picked.length)
    };
    records.busiestWeek = ids(list);
  }

  const places = (list) => new Set(list.filter((e) => e.venueId).map((e) => e.venueId)).size;
  const spans = [...days.keys()].map((start) => rows.filter((e) => e.date >= start && e.date < addDays(start, 7))).sort((a, b) => places(b) - places(a) || datesOf(b).length - datesOf(a).length || a[0].date.localeCompare(b[0].date));
  if (places(spans[0]) > 1) {
    const list = spans[0];
    const stops = [...groupBy(list.filter((e) => e.venueId), (e) => e.venueId).values()].map(([e]) => ({ date: e.date, name: e.venue }));
    facts.week = { dates: [list[0].date, addDays(list[0].date, 6)], venues: places(list), stops: stops.slice(0, 7), more: Math.max(0, stops.length - 7) };
    records.week = ids(list.filter((e) => e.venueId));
  }

  const streakRuns = allDates.reduce((out, date) => {
    if (out.length && addDays(out.at(-1).at(-1), 1) === date) out.at(-1).push(date);
    else out.push([date]);
    return out;
  }, []).sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
  if (streakRuns[0]?.length >= 2) {
    const run = streakRuns[0];
    const runRows = run.flatMap((d) => days.get(d));
    const picked = spaced(run, 4).map((d) => ({ date: d, title: days.get(d)[0].title }));
    facts.streak = { days: run.length, start: run[0], end: run.at(-1), strips: picked, more: Math.max(0, run.length - picked.length) };
    records.streak = ids(runRows);
  }

  const venues = [...groupBy(rows.filter((e) => e.venueId), (e) => e.venueId).values()].map((list) => ({ list, dates: datesOf(list) })).sort((a, b) => b.dates.length - a.dates.length || b.list.length - a.list.length || order(a.list[0].venue, b.list[0].venue) || order(a.list[0].venueId, b.list[0].venueId));
  if (venues[0]?.dates.length > 1) {
    const { list, dates } = venues[0];
    const runs = dates.reduce((out, date) => {
      if (out.length && addDays(out.at(-1).at(-1), 1) === date) out.at(-1).push(date);
      else out.push([date]);
      return out;
    }, []);
    const chapters = spaced(runs, 3);
    facts.venue = { more: dates.length - chapters.flat().length, name: list[0].venue, count: dates.length, sole: dates.length > (venues[1]?.dates.length ?? 0), chapters: chapters.map((run) => ({ dates: run, title: (() => { const t = list.filter((e) => run.includes(e.date)).map((e) => e.title); return labelOf(sharedStart(t)) || t[0]; })() })) };
    records.venue = ids(list);
  }

  const months = [...groupBy(rows, (e) => e.date.slice(0, 7)).entries()].sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  if (months[0][1].length > 1) {
    const [key, list] = months[0];
    const lead = artists.map((a) => ({ a, n: a.rows.filter((e) => list.includes(e)).length })).sort((x, y) => y.n - x.n)[0];
    const picked = spaced([...groupBy(list, (e) => e.date).values()], 5);
    facts.month = { month: Number(key.slice(5)), count: list.length, sole: list.length > (months[1]?.[1].length ?? 0), strips: picked.map((day) => ({ date: day[0].date, title: labelOf(sharedStart(day.map((e) => e.title))) || day[0].title })), more: Math.max(0, list.length - picked.reduce((sum, day) => sum + day.length, 0)) };
    if (lead?.n > 1) facts.month.thread = { name: lead.a.name, count: lead.n };
    records.month = ids(list);
  }

  const roam = artists.map((a) => ({ a, stops: [...groupBy(a.rows.filter((e) => e.venueId), (e) => e.venueId).values()] })).sort((x, y) => y.stops.length - x.stops.length || y.a.events - x.a.events)[0];
  if (roam?.stops.length > 1) {
    const names = spaced(roam.stops, 5).map(([e]) => e.venue);
    facts.roam = { name: roam.a.name, venues: roam.stops.length, names, more: Math.max(0, roam.stops.length - names.length) };
    records.gap = ids(roam.a.rows.filter((e) => e.venueId));
  }

  const cut = artists[3]?.events ?? 1;
  const tiers = cut > 1 ? artists.filter((a) => a.events >= cut) : artists.filter((a) => a.events > 1);
  const lineup = tiers.length <= 8 ? tiers : artists.filter((a) => a.events > cut);
  if (lineup.length > 1) {
    facts.lineup = lineup.map(({ name, events }) => ({ name, events }));
    records.lineup = ids(rows.filter((e) => lineup.some((a) => a.rows.includes(e))));
  }

  if (Number(year) >= HOLIDAYS.from && Number(year) <= HOLIDAYS.to) {
    const list = rows.filter((e) => isWorkday(e.date));
    const worked = datesOf(list);
    facts.timing = { workdays: worked.length, daysOff: facts.dates - worked.length };
    if (worked.length) {
      const shown = spaced(worked, 3);
      facts.weekday = { count: worked.length, events: list.length, days: [1, 2, 3, 4, 5].map((d) => worked.filter((iso) => new Date(iso).getUTCDay() === d).length), shown: shown.map((iso) => ({ date: iso, title: days.get(iso)[0].title, more: days.get(iso).length - 1 })), more: worked.length - shown.length };
      records.weekday = ids(list);
    }
  }

  const listed = rows.filter((e) => e.actors.length);
  const favArtists = artists.filter((a) => favorites.has(a.name) || favorites.has(a.id));
  const identityArtists = favorites.size ? favArtists : artists.slice(0, 5);
  const appearances = identityArtists.reduce((sum, a) => sum + a.events, 0);
  const concentration = appearances ? identityArtists[0].events / appearances : 0;
  const diversity = identityArtists.length > 1 ? (1 - identityArtists.reduce((sum, a) => sum + (a.events / appearances) ** 2, 0)) / (1 - 1 / identityArtists.length) : 0;
  let overlap = 0;
  let pairs = 0;
  for (let i = 0; i < identityArtists.length; i++) for (let j = i + 1; j < identityArtists.length; j++) {
    const a = new Set(identityArtists[i].rows.map((e) => e.id));
    const b = new Set(identityArtists[j].rows.map((e) => e.id));
    const both = [...a].filter((id) => b.has(id)).length;
    overlap += both / (a.size + b.size - both);
    pairs++;
  }
  const turnover = pairs ? 1 - overlap / pairs : 0;
  const identityCutoff = `${year}${log.comparisonCutoff?.slice(4) || '-12-31'}`;
  const elapsedDays = Math.max(1, Math.round((Date.parse(identityCutoff) - Date.parse(`${year}-01-01`)) / DAY) + 1);
  facts.type = {
    events: rows.length,
    dates: facts.dates,
    multiEventDays: busy.length,
    weekdayEvents: facts.weekday?.events ?? 0,
    hops: hops.length,
    listed: listed.length,
    uniqueArtists: identityArtists.length,
    diversity,
    concentration,
    turnover,
    ddScore: diversity * turnover,
    elapsedDays,
    activeShare: facts.dates / elapsedDays,
    lead: identityArtists[0]?.name ?? '',
    leadEvents: identityArtists[0]?.events ?? 0,
    topShare: listed.length && identityArtists[0] ? identityArtists[0].events / listed.length : 0,
    ...(facts.timing ?? {})
  };
  records.style = ids(rows);

  facts.places = derivePlaces(rows, log.places);
  facts.travel = deriveTravel(rows, log.places, log.home);
  if (facts.places) records.places = facts.places.ids;

  facts.moments = spaced(rows, 11).map((e) => ({ id: e.id, title: e.title, date: e.date, venue: e.venue, performers: e.actors.map((a) => a.name) }));
  const ranked = (list) => ({ rows: list.slice(0, 5).map((x) => ({ ...x, rank: 1 + list.filter((y) => y.n > x.n).length })), tied: list.length > 5 ? list.slice(5).filter((x) => x.n === list[4].n).length : 0 });
  facts.top = {
    artists: ranked(artists.map((a) => ({ name: a.name, n: a.events }))),
    favArtists: ranked(favArtists.map((a) => ({ name: a.name, n: a.events }))),
    venues: ranked(venues.map((v) => ({ name: v.list[0].venue, n: v.dates.length })))
  };
  return facts;
};

const FACTS = deriveFacts(LOG);
const GEO_ROWS = normalizeLog(LOG).rows;
const EVENTS = Object.fromEntries(GEO_ROWS.map((e) => [e.id, [e.date, e.title, e.venue]]));
