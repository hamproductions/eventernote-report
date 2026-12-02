import { encode } from 'uqr';
import type { Locale } from '~/contexts/LocaleContext';

export const RECEIPT_FONT = '"BIZ UDGothic", "Osaka-Mono", "MS Gothic", monospace';

export interface ReceiptRow {
  rank: number;
  name: string;
  detail?: string;
  amount: string;
}

export interface ReceiptData {
  locale: Locale;
  title: string;
  period: string;
  userId: string;
  url: string;
  cardholder: string;
  favoritesOnly: boolean;
  printedAt: Date;
  events: ReceiptRow[];
  eventsOmitted: number;
  artists: ReceiptRow[];
  venues: ReceiptRow[];
  totalEvents: number;
  uniqueArtists: number;
  uniqueVenues: number;
  daysOut: number;
  since: string | null;
}

const RECEIPT_COPY = {
  en: {
    receiptFor: 'RECEIPT FOR ',
    favoritesOnly: 'FAVORITES ONLY',
    event: 'EVENT',
    date: 'DATE',
    qty: 'QTY',
    moreEvents: ' MORE EVENTS',
    noEvents: 'NO EVENTS IN THIS PERIOD',
    itemCount: 'ITEM COUNT:',
    totalEvents: 'TOTAL EVENTS:',
    topArtists: 'TOP ARTISTS',
    artist: 'ARTIST',
    amount: 'AMT',
    topVenues: 'TOP VENUES',
    venue: 'VENUE',
    firstEvent: 'FIRST EVENT',
    daysOut: 'DAYS OUT',
    artists: 'ARTISTS',
    venues: 'VENUES',
    total: 'TOTAL',
    thanks: 'THANK YOU FOR VISITING!',
    scan: 'SCAN FOR YOUR FULL REPORT'
  },
  ja: {
    receiptFor: '宛名: ',
    favoritesOnly: 'お気に入りアーティストのイベントのみ',
    event: 'イベント',
    date: '日付',
    qty: '順位',
    moreEvents: '件のイベントを省略',
    noEvents: 'この期間にイベントはありません',
    itemCount: '掲載件数:',
    totalEvents: 'イベント総数:',
    topArtists: 'アーティスト別参加回数',
    artist: 'アーティスト',
    amount: '回数',
    topVenues: '会場別参加回数',
    venue: '会場',
    firstEvent: '初回参加',
    daysOut: '参加日数',
    artists: 'アーティスト数',
    venues: '会場数',
    total: '総イベント数',
    thanks: 'ご利用ありがとうございました',
    scan: '全レポートを見るにはスキャンしてください'
  }
} as const;

const receiptCopy = (locale: Locale) => RECEIPT_COPY[locale];

function printedDate(date: Date, locale: Locale) {
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
  const formatted = new Intl.DateTimeFormat(locale === 'ja' ? 'ja-JP' : 'en-US', options).format(date);
  return locale === 'ja' ? formatted : formatted.toUpperCase();
}

export function receiptText(data: ReceiptData) {
  const copy = receiptCopy(data.locale);
  return [data.title, data.period, data.cardholder, data.userId, printedDate(data.printedAt, data.locale), ...Object.values(copy), ...data.events.flatMap(row => [row.name, row.detail || '', row.amount]), ...data.artists.flatMap(row => [row.name, row.amount]), ...data.venues.flatMap(row => [row.name, row.amount]), data.url]
    .join('')
    .toUpperCase() + '0123456789:#*-/.,()!?@x ';
}

export async function loadReceiptFont(data: ReceiptData) {
  const text = receiptText(data);
  await Promise.all([
    document.fonts.load(`400 16px ${RECEIPT_FONT}`, text),
    document.fonts.load(`700 16px ${RECEIPT_FONT}`, text)
  ]);
}

export function rankRows<T>(items: [T, number][], toName: (item: T) => string, limit: number, locale: Locale = 'en'): ReceiptRow[] {
  const rows: ReceiptRow[] = [];
  let rank = 0;
  let previous: number | null = null;
  items.slice(0, limit).forEach(([item, count], index) => {
    if (count !== previous) rank = index + 1;
    previous = count;
    rows.push({ rank, name: toName(item), amount: locale === 'ja' ? `${count}回` : `x${count}` });
  });
  return rows;
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const char of text) {
    const next = line + char;
    if (context.measureText(next).width <= width || !line) {
      line = next;
      continue;
    }
    const space = line.lastIndexOf(' ');
    if (char !== ' ' && space > 0 && space > line.length - 12) {
      lines.push(line.slice(0, space));
      line = line.slice(space + 1) + char;
    } else {
      lines.push(line.trimEnd());
      line = char === ' ' ? '' : char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawReceipt(data: ReceiptData, width: number) {
  const copy = receiptCopy(data.locale);
  const unit = width / 384;
  const pad = Math.round(2 * unit);
  const body = Math.round(20 * unit);
  const line = Math.round(body * 1.35);
  const inner = width - pad * 2;
  const qtyWidth = Math.round(body * 2.4);
  const amtWidth = Math.round(body * 3.4);
  const itemWidth = inner - qtyWidth - amtWidth;

  const ops: ((context: CanvasRenderingContext2D, y: number) => number)[] = [];
  const measure = document.createElement('canvas').getContext('2d')!;
  const font = (size: number, bold = false) => `${bold ? 700 : 400} ${size}px ${RECEIPT_FONT}`;

  const text = (value: string, options: { size?: number; bold?: boolean; align?: CanvasTextAlign; gap?: number; keepCase?: boolean } = {}) => {
    const size = options.size ?? body;
    const height = Math.round(size * 1.35);
    measure.font = font(size, options.bold);
    const lines = wrap(measure, options.keepCase ? value : value.toUpperCase(), inner);
    ops.push((context, y) => {
      context.font = font(size, options.bold);
      context.textAlign = options.align ?? 'left';
      const x = options.align === 'center' ? width / 2 : options.align === 'right' ? width - pad : pad;
      lines.forEach((value, index) => context.fillText(value, x, y + height * index + size));
      return lines.length * height + (options.gap ?? 0);
    });
  };

  const pair = (left: string, right: string, bold = false) => {
    ops.push((context, y) => {
      context.font = font(body, bold);
      context.textAlign = 'left';
      context.fillText(left.toUpperCase(), pad, y + body);
      context.textAlign = 'right';
      context.fillText(right.toUpperCase(), width - pad, y + body);
      return line;
    });
  };

  const rule = () => {
    ops.push((context, y) => {
      context.font = font(body);
      context.textAlign = 'left';
      const dash = context.measureText('-').width;
      context.fillText('-'.repeat(Math.floor(inner / dash)), pad, y + body * 0.9);
      return line;
    });
  };

  const space = (height = line / 2) => ops.push(() => height);

  const table = (heading: string, amountLabel: string, rows: ReceiptRow[]) => {
    pair(copy.qty + ' ' + heading, amountLabel);
    rule();
    for (const row of rows) {
      measure.font = font(body);
      const nameLines = wrap(measure, row.name.toUpperCase(), itemWidth);
      measure.font = font(Math.round(body * 0.84));
      const detailLines = row.detail ? wrap(measure, `@ ${row.detail}`.toUpperCase(), itemWidth) : [];
      ops.push((context, y) => {
        context.textAlign = 'left';
        context.font = font(body);
        context.fillText(String(row.rank).padStart(2, '0'), pad, y + body);
        nameLines.forEach((value, index) => context.fillText(value, pad + qtyWidth, y + line * index + body));
        context.textAlign = 'right';
        context.fillText(row.amount, width - pad, y + body);
        const small = Math.round(body * 0.84);
        context.textAlign = 'left';
        context.font = font(small);
        const detailTop = y + line * nameLines.length;
        detailLines.forEach((value, index) => context.fillText(value, pad + qtyWidth, detailTop + Math.round(small * 1.3) * index + small));
        return line * nameLines.length + Math.round(small * 1.3) * detailLines.length + Math.round(line * 0.25);
      });
    }
  };

  space(Math.round(line * 0.8));
  text(data.title, { size: Math.round(body * 2), bold: true, align: 'center', gap: Math.round(line * 0.2) });
  text(data.period, { align: 'center', gap: line });
  text(copy.receiptFor + data.cardholder);
  if (data.cardholder !== data.userId) text(`@${data.userId}`);
  if (data.favoritesOnly) text(copy.favoritesOnly);
  text(printedDate(data.printedAt, data.locale));
  rule();

  if (data.events.length) {
    table(copy.event, copy.date, data.events);
    if (data.eventsOmitted > 0) text(data.locale === 'ja' ? data.eventsOmitted + copy.moreEvents : '... ' + data.eventsOmitted + copy.moreEvents, { align: 'center' });
  } else {
    text(copy.noEvents, { align: 'center' });
  }
  rule();
  pair(copy.itemCount, String(data.events.length));
  pair(copy.totalEvents, String(data.totalEvents), true);
  rule();

  if (data.artists.length) {
    text(copy.topArtists, { bold: true, align: 'center' });
    table(copy.artist, copy.amount, data.artists);
    rule();
  }
  if (data.venues.length) {
    text(copy.topVenues, { bold: true, align: 'center' });
    table(copy.venue, copy.amount, data.venues);
    rule();
  }

  if (data.since) pair(copy.firstEvent, data.since);
  pair(copy.daysOut, String(data.daysOut));
  pair(copy.artists, String(data.uniqueArtists));
  pair(copy.venues, String(data.uniqueVenues));
  pair(copy.total, String(data.totalEvents), true);
  rule();
  space(line);
  text(copy.thanks, { align: 'center', gap: Math.round(line * 0.4) });

  const qr = encode(data.url, { ecc: 'M', border: 0 });
  const module = Math.max(2, Math.floor((inner * 0.42) / qr.size));
  ops.push((context, y) => {
    const left = Math.round((width - qr.size * module) / 2);
    qr.data.forEach((row, rowIndex) => row.forEach((dark, column) => {
      if (dark) context.fillRect(left + column * module, y + rowIndex * module, module, module);
    }));
    return qr.size * module + Math.round(line * 0.4);
  });
  text(copy.scan, { size: Math.round(body * 0.84), align: 'center' });
  text(data.url.replace(/^https?:\/\//, ''), { size: Math.round(body * 0.84), align: 'center', keepCase: true });
  space(line);

  const height = ops.reduce((total, op) => total + op(measure, total), 0);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.ceil(height);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000000';
  context.textBaseline = 'alphabetic';
  let y = 0;
  for (const op of ops) y += op(context, y);
  return canvas;
}
