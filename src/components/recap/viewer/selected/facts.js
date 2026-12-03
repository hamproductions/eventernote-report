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
    const sourceRows = normalizeLog({ ...log, events: log.allEvents ?? log.events }).rows;
    const categories = [[], [], []];
    for (const e of sourceRows) {
      categories[!e.actors.length ? 2 : e.actors.some(a => favorites.has(a.name) || favorites.has(a.id)) ? 0 : 1].push(e);
      if (!e.actors.length) unknown += 1;
      else if (e.actors.some((a) => favorites.has(a.name) || favorites.has(a.id))) withFav += 1;
      else withoutFav += 1;
    }
    facts.favSplit = { withFav, withoutFav, unknown, total: sourceRows.length };
    if (withFav + withoutFav > 0) {
      facts.favoriteSplit = { categories: categories.slice(0, 2), total: withFav + withoutFav };
      records.favoriteSplit = categories.slice(0, 2).flatMap(rows => rows.map(row => row.id));
    }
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
    const suffixes = label ? list.map((e) => {
      const rest = tidy(e.title.slice(prefix.length)).replace(/^[\s\-:：・/]+/, '');
      return rest.length >= 2 ? rest : e.title;
    }) : list.map((e) => e.title);
    facts.peak = {
      date: list[0].date, count: list.length, performer: common(list), title: label,
      place: list.every((e) => e.venueId && e.venueId === list[0].venueId) ? list[0].venue : '',
      strips: list.length, more: 0,
      labels: list.map((e) => e.title),
      suffixes
    };
    facts.peak.tieCount = busy.filter(items => items.length === list.length).length;
    records.day = ids(list);
  }
  facts.multiEventDays = busy.length;

  const hops = [...days.values()].map((list) => [...groupBy(list.filter((e) => e.venueId), (e) => e.venueId).values()])
    .filter((places) => places.length > 1)
    .map((places) => {
      const sorted = [...places].sort((a, b) => b.length - a.length || order(a[0].venueId, b[0].venueId) || order(a[0].venue, b[0].venue));
      return { date: places[0][0].date, total: places.length, pair: sorted, rows: places.flat() };
    })
    .sort((x, y) => y.total - x.total || y.rows.length - x.rows.length || x.date.localeCompare(y.date));
  if (hops.length) {
    const show = ({ date, total, pair }) => ({ date, total, more: total - pair.length, places: pair.map((list) => ({ name: list[0].venue, title: list[0].title, events: list, more: 0 })) });
    facts.rooms = { ...show(hops[0]), tieCount: hops.filter(hop => hop.total === hops[0].total).length };
    records.multi = ids(hops[0].rows);
    if (hops.length > 1) {
      const shown = hops.sort((x, y) => x.date.localeCompare(y.date)).map(show);
      facts.hops = { total: hops.length, shown, more: 0 };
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
    const picked = list;
    facts.busiestWeekend = {
      sat, sun: addDays(sat, 1), count: list.length, sole: list.length > (weekends[1]?.[1].length ?? 0),
      strips: picked.map((e) => ({ date: e.date, title: e.title })), more: Math.max(0, list.length - picked.length)
    };
    facts.busiestWeekend.tieCount = weekends.filter(([, items]) => items.length === list.length).length;
    records.busiestWeekend = ids(list);
  }

  const weekCounts = [...days.keys()].map((start) => rows.filter((e) => e.date >= start && e.date < addDays(start, 7)))
    .filter((list) => list.length > 1)
    .sort((a, b) => b.length - a.length || datesOf(b).length - datesOf(a).length || a[0].date.localeCompare(b[0].date));
  if (weekCounts.length) {
    const list = weekCounts[0];
    const picked = list;
    facts.busiestWeek = {
      dates: [list[0].date, addDays(list[0].date, 6)], count: list.length, sole: list.length > (weekCounts[1]?.length ?? 0),
      strips: picked.map((e) => ({ date: e.date, title: e.title })), more: Math.max(0, list.length - picked.length)
    };
    facts.busiestWeek.tieCount = weekCounts.filter(items => items.length === list.length).length;
    records.busiestWeek = ids(list);
  }

  const places = (list) => new Set(list.filter((e) => e.venueId).map((e) => e.venueId)).size;
  const spans = [...days.keys()].map((start) => rows.filter((e) => e.date >= start && e.date < addDays(start, 7))).sort((a, b) => places(b) - places(a) || datesOf(b).length - datesOf(a).length || a[0].date.localeCompare(b[0].date));
  if (places(spans[0]) > 1) {
    const list = spans[0];
    const stops = [...groupBy(list.filter((e) => e.venueId), (e) => e.venueId).values()].map(([e]) => ({ date: e.date, name: e.venue, venueId: e.venueId, ids: ids(list.filter(row => row.venueId === e.venueId)) }));
    facts.week = { dates: [list[0].date, addDays(list[0].date, 6)], venues: places(list), stops, more: 0 };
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
    const picked = run.map(d => ({ date: d, title: days.get(d)[0].title, events: days.get(d) }));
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
    const chapters = runs;
    facts.venue = { venueId: list[0].venueId, more: dates.length - chapters.flat().length, name: list[0].venue, count: dates.length, sole: dates.length > (venues[1]?.dates.length ?? 0), chapters: chapters.map((run) => ({ dates: run, title: list.find(e => run.includes(e.date)).title, events: list.filter(e => run.includes(e.date)) })) };
    records.venue = ids(list);
  }

  const months = [...groupBy(rows, (e) => e.date.slice(0, 7)).entries()].sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  if (months[0][1].length > 1) {
    const [key, list] = months[0];
    const lead = artists.map((a) => ({ a, n: a.rows.filter((e) => list.includes(e)).length })).sort((x, y) => y.n - x.n)[0];
    const picked = list.map(event => [event]);
    facts.month = { month: Number(key.slice(5)), count: list.length, sole: list.length > (months[1]?.[1].length ?? 0), strips: picked.map((day) => ({ date: day[0].date, title: day[0].title })), more: Math.max(0, list.length - picked.reduce((sum, day) => sum + day.length, 0)) };
    if (lead?.n > 1) facts.month.thread = { name: lead.a.name, count: lead.n };
    facts.month.tieCount = months.filter(([, items]) => items.length === list.length).length;
    records.month = ids(list);
  }

  const roam = artists.map((a) => ({ a, stops: [...groupBy(a.rows.filter((e) => e.venueId), (e) => e.venueId).values()] })).sort((x, y) => y.stops.length - x.stops.length || y.a.events - x.a.events)[0];
  if (roam?.stops.length > 1) {
    const names = roam.stops.map(([e]) => e.venue);
    facts.roam = { name: roam.a.name, venues: roam.stops.length, names, visits: roam.stops.map(list => datesOf(list).length), sources: roam.stops.map(list => ids(list)), more: Math.max(0, roam.stops.length - names.length) };
    records.gap = ids(roam.a.rows.filter((e) => e.venueId));
  }

  const cut = artists[49]?.events ?? 1;
  const tiers = cut > 1 ? artists.filter((a) => a.events >= cut) : artists.filter((a) => a.events > 1);
  const lineup = artists.slice(0, 50);
  facts.lineupTied = artists.slice(50).filter(artist => artist.events === lineup.at(-1)?.events).length;
  if (lineup.length > 1) {
    facts.lineup = lineup.map(({ name, events }) => ({ name, events }));
    records.lineup = ids(rows.filter((e) => lineup.some((a) => a.rows.includes(e))));
  }

  if (Number(year) >= HOLIDAYS.from && Number(year) <= HOLIDAYS.to) {
    const list = rows.filter((e) => isWorkday(e.date));
    const worked = datesOf(list);
    facts.timing = { workdays: worked.length, daysOff: facts.dates - worked.length };
    if (worked.length) {
      const shown = worked;
      facts.weekday = { count: worked.length, events: list.length, days: [1, 2, 3, 4, 5].map((d) => worked.filter((iso) => new Date(iso).getUTCDay() === d).length), shown: shown.map((iso) => ({ date: iso, title: days.get(iso)[0].title, events: days.get(iso), more: 0 })), more: worked.length - shown.length };
      records.weekday = ids(list);
    }
  }

  const listed = rows.filter((e) => e.actors.length);
  const favArtists = artists.filter((a) => favorites.has(a.name) || favorites.has(a.id));
  const identityArtists = favorites.size ? favArtists : artists.slice(0, 5);
  const identityCounts = new Map();
  for (const artist of identityArtists) for (const event of artist.rows) identityCounts.set(event.id, (identityCounts.get(event.id) ?? 0) + 1);
  const artistWeights = identityArtists.map(a => a.rows.reduce((sum, e) => sum + 1 / identityCounts.get(e.id), 0));
  const totalWeight = artistWeights.reduce((sum, weight) => sum + weight, 0);
  const concentration = totalWeight ? artistWeights[0] / totalWeight : 0;
  const diversity = totalWeight ? 1 - artistWeights.reduce((sum, weight) => sum + (weight / totalWeight) ** 2, 0) : 0;
  const artistEvents = identityArtists.map(a => new Set(a.rows.map(e => e.id)));
  let overlap = 0;
  let pairWeight = 0;
  for (let i = 0; i < artistEvents.length; i++) for (let j = i + 1; j < artistEvents.length; j++) {
    const a = artistEvents[i];
    const b = artistEvents[j];
    const both = [...a].filter((id) => b.has(id)).length;
    const weight = artistWeights[i] * artistWeights[j];
    overlap += weight * both / (a.size + b.size - both);
    pairWeight += weight;
  }
  const turnover = pairWeight ? 1 - overlap / pairWeight : 0;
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
    artistMix: identityArtists.map(brief),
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
  const ranked = (list) => ({ all: list, rows: list.slice(0, 5).map((x) => ({ ...x, rank: 1 + list.filter((y) => y.n > x.n).length })), tied: list.length > 5 ? list.slice(5).filter((x) => x.n === list[4].n).length : 0 });
  facts.top = {
    artists: ranked(artists.map((a) => ({ name: a.name, n: a.events, ids: ids(a.rows) }))),
    favArtists: ranked(favArtists.map((a) => ({ name: a.name, n: a.events, ids: ids(a.rows) }))),
    venues: ranked(venues.map((v) => ({ name: v.list[0].venue, n: v.dates.length, ids: ids(v.list) })))
  };
  const tied = (groups) => groups.length > 1 ? groups : [];
  const dateGroup = (list, value, unit, end) => ({ date: list[0].date, end, value, unit, ids: ids(list) });
  const personGroup = (artist) => ({ name: artist.name, value: artist.events, unit: 'events', ids: ids(artist.rows) });
  facts.ties = {
    day: tied(busy.filter(list => list.length === busy[0]?.length).map(list => dateGroup(list, list.length, 'events'))),
    multi: tied(hops.filter(hop => hop.total === facts.rooms?.total).map(hop => dateGroup(hop.rows, hop.total, 'venues'))),
    busiestWeekend: tied(weekends.filter(([, list]) => list.length === weekends[0]?.[1].length).map(([sat, list]) => ({ ...dateGroup(list, list.length, 'events', addDays(sat, 1)), date: sat }))),
    busiestWeek: tied(weekCounts.filter(list => list.length === weekCounts[0]?.length).map(list => dateGroup(list, list.length, 'events', addDays(list[0].date, 6)))),
    week: tied(spans.filter(list => places(list) === places(spans[0])).map(list => dateGroup(list, places(list), 'venues', addDays(list[0].date, 6)))),
    streak: tied(streakRuns.filter(run => run.length === streakRuns[0]?.length).map(run => dateGroup(run.flatMap(date => days.get(date)), run.length, 'dates', run.at(-1)))),
    month: tied(months.filter(([, list]) => list.length === months[0]?.[1].length).map(([month, list]) => ({ month: Number(month.slice(5)), value: list.length, unit: 'events', ids: ids(list) }))),
    venue: tied(venues.filter(venue => venue.dates.length === venues[0]?.dates.length).map(venue => ({ name: venue.list[0].venue, value: venue.dates.length, unit: 'dates', ids: ids(venue.list) }))),
    artist: tied(artists.filter(artist => (artist.events === artists[0]?.events || artist.events === artists[Math.min(3, artists.length - 1)]?.events) && artists.filter(other => other.events === artist.events).length > 1).map(personGroup)),
    lineup: facts.lineupTied ? artists.filter(artist => artist.events === lineup.at(-1)?.events).map(personGroup) : []
  };
  return facts;
};

const FACTS = deriveFacts(LOG);
const GEO_ROWS = normalizeLog(LOG).rows;
const EVENTS = Object.fromEntries(GEO_ROWS.map((e) => [e.id, [e.date, e.title, e.venue]]));
