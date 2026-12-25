// pdf service [C]
//
// The order slip: one A5 page with the shop, the customer, the pieces, the
// money and a QR code. Scanning the code opens the public status page
// (status-lookup service) for this order.
//
//   pdfkit document (a Node stream) --Readable.toWeb--> new Response(webStream)
//
// The PDF is made for each request and never saved, so it always shows the
// current balance.

import 'server-only';
import { Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { env } from '@/server/env';
import { logger } from '@/server/logger';
import { formatDate, formatRs, statusLabel } from '@/lib/format';
import type { BookedOrder } from '@/lib/validators/order';
import type { Shop } from '@/lib/validators/shop';

const MARGIN = 36;
const QR_SIZE = 96;

/**
 * The page the QR code opens. The token is the only key to it, and it stays in
 * the query string because status-lookup logs paths without their query.
 */
export function statusUrl(statusToken: string): string {
  return `${env().STATUS_BASE_URL}/s?${new URLSearchParams({ t: statusToken })}`;
}

/**
 * pdfkit's built-in fonts only have Latin letters. Others (e.g. Urdu) would
 * print as random symbols, so they become "?".
 */
export function printable(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e\xa0-\xff]+/g, '?');
}

/** Draws the slip and returns the finished document, ready to be streamed. */
export async function createSlip(order: BookedOrder, shop: Pick<Shop, 'name' | 'phone' | 'address'>, statusToken: string): Promise<PDFKit.PDFDocument> {
  const qr = await QRCode.toBuffer(statusUrl(statusToken), { margin: 0, width: QR_SIZE * 4 });

  const doc = new PDFDocument({ size: 'A5', margin: MARGIN, info: { Title: `Order ${order.orderNo}` } });
  const width = doc.page.width - 2 * MARGIN;
  const bottom = doc.page.height - MARGIN;

  /** Label on the left, value on the right, on one line. */
  const line = (label: string, value: string, font = 'Helvetica') => {
    const y = doc.y;
    doc.font(font).fontSize(10);
    doc.text(printable(label), MARGIN, y, { width: width - 90, height: 12, ellipsis: true });
    doc.text(printable(value), MARGIN + width - 85, y, { width: 85, align: 'right' });
    doc.y = y + 16;
  };
  const rule = () => {
    doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + width, doc.y).lineWidth(0.5).stroke();
    doc.y += 8;
  };

  // Shop
  doc.font('Helvetica-Bold').fontSize(16).text(printable(shop.name), { align: 'center' });
  const contact = [shop.address, shop.phone].filter(Boolean).join(' | ');
  if (contact) doc.font('Helvetica').fontSize(9).text(printable(contact), { align: 'center' });
  doc.moveDown();
  rule();

  // Order and customer
  doc.font('Helvetica-Bold').fontSize(13).text(`Order ${order.orderNo}`, MARGIN);
  doc.font('Helvetica').fontSize(10);
  doc.text(printable(`${order.customer.name} | ${order.customer.phone}`));
  doc.text(`Booked: ${formatDate(order.bookedOn)}`);
  doc.font('Helvetica-Bold').text(`Due: ${formatDate(order.dueDate)}`);
  doc.font('Helvetica').text(`Status: ${statusLabel(order.status)}`);
  doc.moveDown();
  rule();

  // Pieces
  order.items.forEach((item, i) => {
    if (doc.y + 16 > bottom) doc.addPage();
    line(`${i + 1}. ${item.garmentName}${item.fabricNote ? ` (${item.fabricNote})` : ''}`, formatRs(item.price));
  });

  // Money and QR code stay together: start a new page if they don't fit.
  if (doc.y + QR_SIZE + 90 > bottom) doc.addPage();
  rule();
  line('Total', formatRs(order.total));
  line('Paid', formatRs(order.paid));
  line('Balance due', formatRs(order.balance), 'Helvetica-Bold');
  doc.y += 8;
  const qrTop = doc.y;
  doc.image(qr, MARGIN, qrTop, { width: QR_SIZE });
  doc
    .font('Helvetica')
    .fontSize(10)
    .text('Scan to check your order on your phone. Please bring this slip when you collect it.', MARGIN + QR_SIZE + 14, qrTop + 30, {
      width: width - QR_SIZE - 14,
    });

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
