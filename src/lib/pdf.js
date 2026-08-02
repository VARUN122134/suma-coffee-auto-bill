import { jsPDF } from 'jspdf';

const PW = 595.28;
const LM = 50;
const RM = 545;
const HELV = 'helvetica';

const C = {
  sno: LM,
  snoR: LM + 28,
  desc: LM + 36,
  descR: LM + 284,
  rate: LM + 292,
  rateR: LM + 362,
  qty: LM + 370,
  qtyR: LM + 434,
  amt: LM + 442,
  amtR: RM,
};

function fmtD(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function money(n) {
  return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function hr(doc, y) {
  doc.setDrawColor(50, 50, 50);
  doc.setLineWidth(1.2);
  doc.line(LM, y, RM, y);
}

function infoRow(doc, label, value, y) {
  doc.setFont(HELV, 'bold');
  doc.setFontSize(11);
  const vw = doc.getTextWidth(value);
  doc.setFont(HELV, 'normal');
  doc.setFontSize(10);
  doc.text(label, RM - vw - 8, y, { align: 'right' });
  doc.setFont(HELV, 'bold');
  doc.setFontSize(11);
  doc.text(value, RM, y, { align: 'right' });
}

function tblHdr(doc, top) {
  doc.setFillColor(240, 235, 228);
  doc.setDrawColor(80, 80, 80);
  doc.setLineWidth(0.5);
  doc.rect(C.sno, top, C.amtR - C.sno, 22, 'FD');
  doc.setLineWidth(0.3);
  doc.line(C.snoR, top, C.snoR, top + 22);
  doc.line(C.descR, top, C.descR, top + 22);
  doc.line(C.rateR, top, C.rateR, top + 22);
  doc.line(C.qtyR, top, C.qtyR, top + 22);
  doc.line(C.amtR, top, C.amtR, top + 22);
  doc.setFont(HELV, 'bold');
  doc.setFontSize(10);
  doc.text('S.NO', (C.sno + C.snoR) / 2, top + 14, { align: 'center' });
  doc.text('DESCRIPTION', C.desc + 2, top + 14);
  doc.text('RATE', (C.rate + C.rateR) / 2, top + 14, { align: 'center' });
  doc.text('QTY', (C.qty + C.qtyR) / 2, top + 14, { align: 'center' });
  doc.text('AMOUNT', C.amtR, top + 14, { align: 'right' });
}

export function buildInvoicePdf(shop, inv) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const shopName = (shop.name || 'SUMA COFFEE').toUpperCase();
  const addr = shop.address || '';

  // ---- header ----
  doc.setFont(HELV, 'bold');
  doc.setFontSize(24);
  doc.text(shopName, PW / 2, 76, { align: 'center' });

  doc.setFont(HELV, 'normal');
  doc.setFontSize(10);
  const alines = doc.splitTextToSize(addr, 490);
  let ay = 94;
  for (const l of alines) { doc.text(l, PW / 2, ay, { align: 'center' }); ay += 12; }

  const xtra = [];
  if (shop.phone) xtra.push('Ph: ' + shop.phone);
  if (shop.gstin) xtra.push('GSTIN: ' + shop.gstin);
  if (xtra.length) { doc.setFontSize(9.5); doc.text(xtra.join('  |  '), PW / 2, ay, { align: 'center' }); ay += 12; }

  hr(doc, ay + 6);
  let y = ay + 28;

  // ---- INVOICE title ---
  doc.setFont(HELV, 'bold');
  doc.setFontSize(17);
  doc.text('INVOICE', PW / 2, y, { align: 'center' });
  y += 22;

  // ---- right info block ---
  infoRow(doc, 'Invoice No', inv.invoiceNo.toString(), y);
  y += 14;
  infoRow(doc, 'Date', fmtD(inv.date), y);
  y += 18;

  if (inv.from && inv.to && inv.from !== inv.to) {
    infoRow(doc, 'Period', fmtD(inv.from) + '  -  ' + fmtD(inv.to), y);
    y += 16;
  }

  y += 8;
  doc.setFont(HELV, 'bold');
  doc.setFontSize(10);
  doc.text('TO,', LM, y);
  y += 16;
  doc.setFontSize(12);
  doc.text(inv.customerName, LM + 2, y);
  y += 16;
  doc.setFont(HELV, 'normal');
  doc.setFontSize(10);
  if (inv.place) { doc.text(inv.place, LM + 2, y); y += 14; }
  y += 12;

  // ---- table ---
  const tblTop = y;
  tblHdr(doc, tblTop);
  let rowTop = tblTop + 22;

  inv.lines.forEach((line, i) => {
    const period = !!(line.period && line.period.trim());
    const rowH = period ? 42 : 32;

    if (rowTop + rowH > 740) {
      doc.addPage();
      rowTop = 55;
      tblHdr(doc, rowTop);
      rowTop += 22;
    }

    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.rect(C.sno, rowTop, C.amtR - C.sno, rowH);
    doc.line(C.snoR, rowTop, C.snoR, rowTop + rowH);
    doc.line(C.descR, rowTop, C.descR, rowTop + rowH);
    doc.line(C.rateR, rowTop, C.rateR, rowTop + rowH);
    doc.line(C.qtyR, rowTop, C.qtyR, rowTop + rowH);
    doc.line(C.amtR, rowTop, C.amtR, rowTop + rowH);

    doc.setFont(HELV, 'bold');
    doc.setFontSize(11);
    doc.text(String(i + 1), (C.sno + C.snoR) / 2, rowTop + rowH / 2 + 4, { align: 'center' });
    doc.setFont(HELV, 'normal');
    doc.setFontSize(10.5);
    doc.text(line.description, C.desc + 2, rowTop + rowH / 2 + 4);
    if (period) {
      doc.setFontSize(9);
      doc.text(line.period, C.desc + 2, rowTop + rowH - 7);
    }
    doc.setFontSize(10);
    doc.text('Rs.' + line.rate + '/' + line.unit, (C.rate + C.rateR) / 2, rowTop + rowH / 2 + 4, { align: 'center' });
    doc.text(String(line.qty), C.qtyR, rowTop + rowH / 2 + 4, { align: 'right' });
    doc.text(money(line.amount), C.amtR, rowTop + rowH / 2 + 4, { align: 'right' });

    rowTop += rowH;
  });

  hr(doc, rowTop + 2);

  // ---- total ---
  const totTop = rowTop + 10;
  const totH = 44;
  doc.setLineWidth(1);
  doc.setDrawColor(50, 50, 50);
  doc.rect(C.sno, totTop, C.amtR - C.sno, totH);

  doc.setFont(HELV, 'bold');
  doc.setFontSize(12);
  doc.text('TOTAL', C.desc + 2, totTop + 22);
  doc.setFontSize(14);
  doc.text(money(inv.total), C.amtR, totTop + 20, { align: 'right' });
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  doc.text(inv.totalWords, C.desc + 2, totTop + 38);

  // ---- footer ---
  const fy = Math.max(530, totTop + totH + 50);
  doc.setTextColor(0, 0, 0);
  doc.setFont(HELV, 'bold');
  doc.setFontSize(10.5);
  doc.text(shop.footer || 'FOR ' + shopName, RM, fy, { align: 'right' });
  doc.setFont(HELV, 'normal');
  doc.setFontSize(9);
  doc.text('AUTHORISED SIGNATURE', RM, fy + 35, { align: 'right' });
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7.5);
  doc.text('This is a computerised generated bill.', LM, fy + 62);

  return doc;
}

export function downloadInvoicePdf(shop, inv) {
  const doc = buildInvoicePdf(shop, inv);
  const shrt = (inv.customerName || 'invoice').replace(/[^a-z0-9]+/gi, '').slice(0, 12);
  const fname = 'INV-' + String(inv.invoiceNo || 0).padStart(4, '0') + '-' + shrt + '-' + fmtD(inv.date || '').replace(/\//g, '');
  doc.save(fname + '.pdf');
}

export function printInvoicePdf(shop, inv) {
  buildInvoicePdf(shop, inv).output('dataurlnewwindow');
}