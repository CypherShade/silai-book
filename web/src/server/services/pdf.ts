// pdf service [C]
//
// The order slip: an A5 page with the shop, the order number and due date, the
// customer, the pieces, the money and a QR code. Black on white only, so any
// printer can print it. Scanning the code opens the public status page
// (status-lookup service) for this order.
//
//   pdfkit document (a Node stream) --Readable.toWeb--> new Response(webStream)
//
// The PDF is made for each request and never saved, so it always shows the
// current balance.

import 'server-only';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { env } from '@/server/env';
import { logger } from '@/server/logger';
import { formatDate, formatRs } from '@/lib/format';
import type { BookedOrder } from '@/lib/validators/order';
import type { Shop } from '@/lib/validators/shop';

const MARGIN = 30;
const QR_SIZE = 84;

/**
 * The page the QR code opens. The token is the only key to it, and it stays in
 * the query string because status-lookup logs paths without their query.
 */
export function statusUrl(statusToken: string): string {
  return `${env().STATUS_BASE_URL}/s?${new URLSearchParams({ t: statusToken })}`;
}

/** Letters, marks and digits of Urdu, which the Naskh fonts have. */
const URDU = '\u0600-\u06ff';
const hasUrdu = (text: string) => new RegExp(`[${URDU}]`).test(text);

/**
 * The slip's fonts have Latin and Urdu letters. Others (e.g. emoji) would
 * print as random symbols, so they become "?".
 */
export function printable(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u200b-\u200f\u2066-\u2069]/g, '') // invisible direction marks
    .replace(/[^\x20-\x7e\xa0-\xff\u0600-\u06ff]+/g, '?');
}

interface Token {
  text: string;
  urdu: boolean;
  /** A space comes before it. */
  spaced: boolean;
}

/**
 * The order in which one line's words are drawn, from left to right. pdfkit
 * joins the letters inside an Urdu word, but would put the words themselves in
 * English order. Exported for tests.
 */
export function visualOrder(words: Token[]): Token[] {
  const rightToLeft = words.find((w) => w.urdu || /[a-z]/i.test(w.text))?.urdu ?? false;
  // Neighbours in the same direction form a run. A number or a sign goes with the words before it.
  const runs: { urdu: boolean; words: Token[] }[] = [];
  for (const w of words) {
    const last = runs.at(-1);
    const urdu = w.urdu || (!/[a-z]/i.test(w.text) && (last?.urdu ?? rightToLeft));
    if (last && last.urdu === urdu) last.words.push(w);
    else runs.push({ urdu, words: [w] });
  }
  const drawn = runs.map((r) => (r.urdu ? r.words.reverse() : r.words));
  return (rightToLeft ? drawn.reverse() : drawn).flat();
}

function tokens(text: string): Token[] {
  return text
    .trim()
    .split(/\s+/)
    .flatMap((word) =>
      (word.match(new RegExp(`[${URDU}]+|[^${URDU}]+`, 'g')) ?? []).map((part, i) => ({ text: part, urdu: hasUrdu(part), spaced: i === 0 })),
    );
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

/** Fonts in src/assets/slip. next.config.ts copies them into the standalone build. */
const FONT_DIR = join(process.cwd(), 'src', 'assets', 'slip');
const FONTS = {
  name: 'playfair-bold.ttf',
  title: 'playfair.ttf',
  text: 'garamond.ttf',
  bold: 'garamond-bold.ttf',
  script: 'allison.ttf',
  urdu: 'naskh.woff',
  urduBold: 'naskh-bold.woff',
} as const;

/** 'Rafiq Tailors' -> ['RAFIQ', 'TAILORS']; a very short first word takes the next one along ('AL MADINA'). */
export function splitShopName(name: string): [string, string] {
  const words = printable(name).trim().toUpperCase().split(/\s+/);
  const first = words.length > 1 && words[0]!.length <= 2 ? 2 : 1;
  return [words.slice(0, first).join(' '), words.slice(first).join(' ')];
}

/** Draws the slip and returns the finished document, ready to be streamed. */
export async function createSlip(order: BookedOrder, shop: Pick<Shop, 'name' | 'phone' | 'address'>, statusToken: string): Promise<PDFKit.PDFDocument> {
  const qr = await QRCode.toBuffer(statusUrl(statusToken), { margin: 0, width: QR_SIZE * 4 });

  // bufferPages: the footer and page numbers are drawn once all pages are known.
  const doc = new PDFDocument({ size: 'A5', margin: MARGIN, bufferPages: true, info: { Title: `Order ${order.orderNo}` } });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, join(FONT_DIR, file));

  const width = doc.page.width - 2 * MARGIN;
  const right = MARGIN + width;
  const footerTop = doc.page.height - 50;
  const bottom = footerTop - 12;

  const rule = (x1: number, y1: number, x2: number, y2: number, weight = 0.7) =>
    doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(weight).stroke('black');
  /** Spaced capitals. pdfkit adds the spacing after the last letter too, so right-aligned text is moved back by it. */
  const caps = (text: string, x: number, y: number, size: number, options: PDFKit.Mixins.TextOptions = {}, font: keyof typeof FONTS = 'text') =>
    doc.font(font).fontSize(size).text(text.toUpperCase(), x, y, { characterSpacing: size * 0.16, ...options });
  /** The largest size up to `max` at which `text` fits into `room`. */
  const fit = (text: string, font: keyof typeof FONTS, max: number, room: number, spacing = 0) => {
    const at1 = doc.font(font).fontSize(100).widthOfString(text) / 100 + text.length * spacing;
    return Math.min(max, room / at1);
  };

  const urduFont = (font: keyof typeof FONTS) => (font === 'bold' || font === 'name' ? 'urduBold' : 'urdu');
  const tokenWidth = (t: Token, font: keyof typeof FONTS, size: number) =>
    doc.font(t.urdu ? urduFont(font) : font).fontSize(size).widthOfString(t.text);
  /** Text that may be Urdu, English or both, wrapped to `room`. Returns the y below it. Draws nothing when `dry`. */
  const write = (text: string, font: keyof typeof FONTS, size: number, x: number, top: number, room: number, { maxLines = Infinity, dry = false } = {}) => {
    const clean = printable(text);
    if (!hasUrdu(clean)) {
      doc.font(font).fontSize(size);
      const lineHeight = doc.currentLineHeight(true);
      const options = maxLines === Infinity ? { width: room } : { width: room, height: lineHeight * maxLines, ellipsis: true };
      if (dry) return top + doc.heightOfString(clean, options);
      doc.text(clean, x, top, options);
      return doc.y;
    }
    const space = doc.font(font).fontSize(size).widthOfString(' ');
    const lines: Token[][] = [[]];
    let used = 0;
    for (const t of tokens(clean)) {
      const w = tokenWidth(t, font, size) + (t.spaced ? space : 0);
      if (used > 0 && used + w > room) {
        lines.push([]);
        used = 0;
      }
      lines.at(-1)!.push(t);
      used += w;
    }
    // Naskh letters reach higher and lower than Latin ones.
    const lineHeight = size * 1.6;
    const shown = lines.slice(0, maxLines);
    if (!dry) {
      shown.forEach((line, i) => {
        let at = x;
        for (const [n, t] of visualOrder(line).entries()) {
          if (n > 0) at += space;
          const w = tokenWidth(t, font, size);
          doc.text(t.text, at, top + size * 1.05 + i * lineHeight, { baseline: 'alphabetic', lineBreak: false });
          at += w;
        }
      });
    }
    return top + shown.length * lineHeight;
  };

  // --- Shop, top left -------------------------------------------------------
  const urduShop = hasUrdu(printable(shop.name));
  const [first, rest] = urduShop ? [printable(shop.name), ''] : splitShopName(shop.name);
  const nameRoom = width * 0.52;
  const nameSize = fit(first, urduShop ? 'urduBold' : 'name', urduShop ? 26 : 38, nameRoom);
  doc.font('name').fontSize(nameSize);
  const nameWidth = Math.max(doc.widthOfString(first), rest ? 120 : 0);
  // Set on its baseline: the capitals start at the margin's top edge whatever the size.
  if (urduShop) write(first, 'name', nameSize, MARGIN, 36, nameRoom * 1.1, { maxLines: 1 });
  else doc.text(first, MARGIN - 1, 40 + (38 - nameSize) * 0.9 - 12, { lineBreak: false });
  let y = 40 + 38 * 0.9 + 4;
  if (rest) {
    const size = fit(rest, 'title', 13, nameWidth - 34, 0.24);
    doc.font('title').fontSize(size);
    const spacing = size * 0.24;
    const w = doc.widthOfString(rest) + rest.length * spacing;
    const x = MARGIN + (nameWidth - w + spacing) / 2;
    doc.text(rest, x, y, { characterSpacing: spacing, lineBreak: false });
    const lineY = y + size * 0.72;
    if (x - MARGIN > 14) {
      rule(MARGIN, lineY, x - 9, lineY);
      rule(MARGIN + nameWidth - (x - MARGIN - 9), lineY, MARGIN + nameWidth, lineY);
    }
    y += size + 10;
  }

  // --- Which order and when, top right --------------------------------------
  const infoLeft = MARGIN + width * 0.6;
  const infoWidth = right - infoLeft;
  const title = order.status === 'cancelled' ? 'CANCELLED' : 'ORDER SLIP';
  const titleSize = fit(title, 'title', 20, infoWidth, 0.06);
  doc.font('title').fontSize(titleSize).text(title, infoLeft, 42, { characterSpacing: titleSize * 0.06, lineBreak: false });
  rule(infoLeft, 74, infoLeft + 26, 74, 1);
  const info = (label: string, value: string, top: number, font: 'text' | 'bold' = 'text') => {
    caps(label, infoLeft, top + 0.6, 7, { lineBreak: false });
    doc.font(font).fontSize(font === 'bold' ? 12 : 9.5).text(value, infoLeft + 47, top - (font === 'bold' ? 3.4 : 1.6), { width: infoWidth - 47, lineBreak: false });
  };
  info('Order', order.orderNo, 86, 'bold');
  info('Booked', formatDate(order.bookedOn).replace(/^\w+, /, ''), 101);
  // The due date is what both sides look for, so it gets the dark bar.
  doc.rect(infoLeft - 7, 117, infoWidth + 7, 22).fill('black');
  doc.fillColor('white');
  caps(order.status === 'cancelled' ? 'Was due' : 'Due', infoLeft, 125, 7, { lineBreak: false });
  doc.font('bold').fontSize(10.5).text(formatDate(order.dueDate), infoLeft + 35, 121, { width: infoWidth - 43, align: 'right', lineBreak: false });
  doc.fillColor('black');

  // --- Customer -------------------------------------------------------------
  y = Math.max(y + 16, 122);
  caps('Order for', MARGIN, y, 7);
  y = write(order.customer.name, 'bold', 14, MARGIN, y + 11, width * 0.55);
  doc.font('text').fontSize(10.5).text(printable(order.customer.phone), MARGIN, y + 1);
  y = Math.max(doc.y, 142) + 16;

  // --- Pieces ---------------------------------------------------------------
  const col = { no: MARGIN + 10, garment: MARGIN + 36, who: MARGIN + width * 0.62, price: right - 86 };
  const priceWidth = 76;
  const garmentWidth = col.who - col.garment - 12;
  const tableHead = (top: number) => {
    doc.rect(MARGIN, top, width, 21).fill('black');
    doc.fillColor('white');
    caps('#', col.no, top + 7, 7.5, { lineBreak: false });
    caps('Garment', col.garment, top + 7, 7.5, { lineBreak: false });
    caps('For', col.who, top + 7, 7.5, { lineBreak: false });
    caps('Price', col.price, top + 7, 7.5, { width: priceWidth, align: 'right' });
    doc.fillColor('black');
    return top + 21;
  };
  const newPage = () => {
    doc.addPage();
    doc.font('bold').fontSize(13).text(`Order ${order.orderNo}, continued`, MARGIN, 36);
    return 62;
  };

  y = tableHead(y);
  order.items.forEach((item, i) => {
    const note = item.fabricNote ?? '';
    const noteHeight = note ? write(note, 'text', 9, 0, 0, garmentWidth, { dry: true }) : 0;
    const height = 22 + noteHeight + (note ? 1 : 0);
    if (y + height > bottom) y = tableHead(newPage());
    doc.font('text').fontSize(10.5);
    doc.text(String(i + 1), col.no, y + 4.5, { lineBreak: false });
    doc.text(formatRs(item.price), col.price, y + 4.5, { width: priceWidth, align: 'right' });
    write(item.profileLabel ?? '', 'text', 10.5, col.who, y + 4.5, col.price - col.who - 4, { maxLines: 1 });
    write(item.garmentName, 'bold', 10.5, col.garment, y + 4.5, garmentWidth, { maxLines: 1 });
    if (note) write(note, 'text', 9, col.garment, y + 18.5, garmentWidth);
    y += height;
    rule(MARGIN, y, right, y, 0.35);
  });

  // --- QR code and money: always together, at the foot of the page ------------
  // The thanks go below them, and are left out when only that would need a new page.
  const withThanks = 180;
  const withoutThanks = QR_SIZE + 18;
  if (y + withoutThanks > bottom) y = newPage();
  const thankful = y + withThanks <= bottom;
  const closing = thankful ? withThanks : withoutThanks;
  const top = Math.max(y + 16, bottom - closing + 6);

  doc.image(qr, MARGIN, top, { width: QR_SIZE });
  const besideQr = MARGIN + QR_SIZE + 12;
  const divider = MARGIN + width * 0.56;
  caps('Scan to', besideQr, top + 22, 7.5, { width: divider - besideQr - 6 });
  caps('follow', besideQr, top + 34, 7.5, { width: divider - besideQr - 6 });
  caps('your order', besideQr, top + 46, 7.5, { width: divider - besideQr - 2, characterSpacing: 0.8 });

  rule(divider, top, divider, top + QR_SIZE);
  const moneyLeft = divider + 14;
  const moneyWidth = right - moneyLeft;
  const money = (label: string, value: string, at: number, size: number, font: 'text' | 'bold') => {
    doc.font(font).fontSize(size).text(label, moneyLeft, at, { lineBreak: false });
    doc.text(value, moneyLeft, at, { width: moneyWidth, align: 'right' });
  };
  money('Total', formatRs(order.total), top + 3, 11, 'text');
  money('Paid', formatRs(order.paid), top + 21, 11, 'text');
  rule(moneyLeft, top + 45, right, top + 45);
  if (order.balance > 0) money('Balance', formatRs(order.balance), top + 53, 15, 'bold');
  else money('Balance', 'Paid in full', top + 53, 13, 'bold');

  if (thankful) {
    const thanks = top + QR_SIZE + 10;
    doc.font('script').fontSize(46).text('Thank You', MARGIN - 2, thanks, { lineBreak: false });
    const forChoosing = urduShop ? 'for choosing us' : `for choosing ${printable(shop.name)}`;
    const thanksSize = Math.min(7.5, fit(forChoosing.toUpperCase(), 'text', 7.5, width * 0.62, 0.16));
    caps(forChoosing, MARGIN + 8, thanks + 57, thanksSize, { lineBreak: false });

    // The shop's initial in running stitch, where the reference had a watermark
    doc.save().dash(3.4, { space: 2.6 }).lineWidth(0.8).lineCap('round');
    const initial = first.charAt(0);
    doc.font(urduShop ? 'urduBold' : 'name').fontSize(86);
    doc.text(initial, right - doc.widthOfString(initial) - 2, thanks - 34, { stroke: true, fill: false, lineBreak: false });
    doc.undash().restore();
  }

  // --- Footer on every page ---------------------------------------------------
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // or pdfkit starts a new page for text this low
    if (shop.phone || shop.address || count > 1) rule(MARGIN, footerTop, right, footerTop);
    const textY = footerTop + 11;
    let x = MARGIN;
    if (shop.phone) {
      // A phone handset in a ring
      doc.circle(x + 6, textY + 5.5, 6).lineWidth(0.8).stroke();
      doc.save().translate(x + 2.6, textY + 2.1).scale(0.28);
      doc.path('M5 1 9 6 7 10Q10 16 15 18L19 16 24 20Q22 25 17 24 3 20 1 7 1 2 5 1Z').fill('black').restore();
      doc.font('text').fontSize(9).text(printable(shop.phone), x + 17, textY, { lineBreak: false });
      x += 17 + doc.widthOfString(printable(shop.phone)) + 12;
      if (shop.address) rule(x, textY - 2, x, textY + 13);
      x += 12;
    }
    if (shop.address) {
      // A map pin
      doc.path(`M${x + 5} ${textY + 12}Q${x} ${textY + 6} ${x} ${textY + 4}A5 5 0 0 1 ${x + 10} ${textY + 4}Q${x + 10} ${textY + 6} ${x + 5} ${textY + 12}Z`).fill('black');
      doc.circle(x + 5, textY + 4, 1.8).fill('white');
      doc.fillColor('black');
      write(shop.address, 'text', 9, x + 16, textY, right - x - 16 - (count > 1 ? 60 : 0), { maxLines: 1 });
    }
    if (count > 1) doc.font('text').fontSize(9).text(`Page ${i + 1} of ${count}`, right - 60, textY, { width: 60, align: 'right' });
  }

  doc.end();
  return doc;
}

/** The slip as a streamed HTTP response, opened in the browser's PDF viewer. */
export async function streamSlip(order: BookedOrder, shop: Pick<Shop, 'name' | 'phone' | 'address'>, statusToken: string): Promise<Response> {
  const doc = await createSlip(order, shop, statusToken);
  doc.on('error', (error) => logger.error('slip failed', { error, orderId: order.id }));
  const body = Readable.toWeb(doc as unknown as Readable) as unknown as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${order.orderNo}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}
