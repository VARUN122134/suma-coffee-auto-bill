import { buildInvoicePdf } from './src/lib/pdf.js';
import { numberToWordsIndian } from './src/lib/numberToWords.js';
import fs from 'node:fs';

const shop = {
  name: 'SUMA COFFEE',
  address: 'NO: 5, SREE KANNAN COMPLEX, DINDUGAL MAIN ROAD, KARUMANDAPAM, TRICHY- 620001.',
  phone: '98431 23456',
  gstin: '33AABCS1234F1Z5',
  footer: 'FOR SUMA COFFEE',
};

const outDir = 'E:\\AUTO BILL\\samples';
fs.mkdirSync(outDir, { recursive: true });

const samples = [
  {
    file: 'SAMPLE-1-Monthly-ADVANCE.pdf',
    inv: {
      invoiceNo: 5,
      date: '2026-07-01',
      customerName: 'ADVANCED ENGINEERING SERVICES',
      place: 'TRICHY.',
      lines: [
        { description: 'COFFEE SUPPLYING', period: '(01/06/2026-30/06/2026)', unit: 'PER CUP', rate: 13, qty: 832, amount: 10816 },
        { description: 'SNACKS', period: '(01/06/2026-30/06/2026)', unit: 'PER PCS', rate: 8, qty: 392, amount: 3136 },
      ],
    },
  },
  {
    file: 'SAMPLE-2-Monthly-ASPIRE.pdf',
    inv: {
      invoiceNo: 8,
      date: '2026-08-03',
      customerName: 'ASPIRE ENGINEERING SERVICES',
      place: 'TRICHY.',
      lines: [
        { description: 'COFFEE SUPPLYING', period: '(01/07/2026-31/07/2026)', unit: 'PER CUP', rate: 13, qty: 533, amount: 6929 },
        { description: 'SNACKS', period: '(01/07/2026-31/07/2026)', unit: 'PER PCS', rate: 8, qty: 256, amount: 2048 },
      ],
    },
  },
  {
    file: 'SAMPLE-3-Instant-WalkIn.pdf',
    inv: {
      invoiceNo: 12,
      date: '2026-07-31',
      customerName: 'MURUGAN TEA STALL',
      place: 'THILLAI NAGAR, TRICHY.',
      lines: [
        { description: 'COFFEE SUPPLYING', period: '', unit: 'PER CUP', rate: 13, qty: 20, amount: 260 },
        { description: 'SNACKS', period: '', unit: 'PER PCS', rate: 8, qty: 10, amount: 80 },
        { description: 'FILTER COFFEE POWDER 500G', period: '', unit: 'PER PACK', rate: 45, qty: 2, amount: 90 },
      ],
    },
  },
  {
    file: 'SAMPLE-4-MultiItem-Office.pdf',
    inv: {
      invoiceNo: 14,
      date: '2026-07-31',
      customerName: 'SREE SAI SOFTWARE SOLUTIONS',
      place: 'KARUMANDAPAM, TRICHY.',
      lines: [
        { description: 'COFFEE SUPPLYING', period: '(01/07/2026-31/07/2026)', unit: 'PER CUP', rate: 13, qty: 720, amount: 9360 },
        { description: 'SNACKS', period: '(01/07/2026-31/07/2026)', unit: 'PER PCS', rate: 8, qty: 310, amount: 2480 },
        { description: 'TEA SUPPLYING', period: '(01/07/2026-31/07/2026)', unit: 'PER CUP', rate: 10, qty: 150, amount: 1500 },
        { description: 'COLD COFFEE', period: '(01/07/2026-31/07/2026)', unit: 'PER GLASS', rate: 25, qty: 60, amount: 1500 },
      ],
    },
  },
];

for (const s of samples) {
  const total = s.inv.lines.reduce((sum, l) => sum + l.amount, 0);
  const inv = { ...s.inv, total, totalWords: numberToWordsIndian(total) };
  const doc = buildInvoicePdf(shop, inv);
  const buf = Buffer.from(doc.output('arraybuffer'));
  fs.writeFileSync(`${outDir}\\${s.file}`, buf);
  console.log(`${s.file}  |  #${inv.invoiceNo}  |  ${inv.customerName}  |  Rs ${total}  |  ${inv.totalWords}`);
}
console.log('saved to', outDir);
