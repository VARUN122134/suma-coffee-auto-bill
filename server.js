import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const INVOICES_DIR = path.join(DATA_DIR, 'invoices');
const PORT = process.env.PORT || 5174;

const DEFAULT_DATA = {
  shop: {
    name: 'SUMA COFFEE',
    address: 'NO: 5, SREE KANNAN COMPLEX, DINDUGAL MAIN ROAD, KARUMANDAPAM, TRICHY- 620001.',
    phone: '',
    gstin: '',
    footer: 'FOR SUMA COFFEE',
  },
  items: [
    { id: 'it-coffee', name: 'COFFEE SUPPLYING', unit: 'PER CUP', rate: 13, short: 'COFFEE' },
    { id: 'it-snacks', name: 'SNACKS', unit: 'PER PCS', rate: 8, short: 'SNACKS' },
  ],
  customers: [
    { id: 'cu-advance', name: 'ADVANCED ENGINEERING SERVICES', place: 'TRICHY.' },
    { id: 'cu-aspire', name: 'ASPIRE ENGINEERING SERVICES', place: 'TRICHY.' },
  ],
  entries: [],
  invoices: [],
  nextInvoiceNo: 9,
};

function load() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DATA, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

let db = load();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function backup() {
  try {
    fs.mkdirSync(path.join(DATA_DIR, 'backup'), { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    fs.copyFileSync(DB_FILE, path.join(DATA_DIR, 'backup', `db-${stamp}.json`));
  } catch {}
}

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function computeInvoice(customerId, from, to) {
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error('Customer not found');
  const sums = {};
  for (const e of db.entries) {
    if (e.customerId !== customerId) continue;
    if (e.date < from || e.date > to) continue;
    sums[e.itemId] = (sums[e.itemId] || 0) + (Number(e.qty) || 0);
  }
  const lines = db.items
    .map((item) => ({
      itemId: item.id,
      description: item.name,
      period: `(${fmtDate(from)}-${fmtDate(to)})`,
      unit: item.unit,
      rate: Number(item.rate),
      qty: sums[item.id] || 0,
      amount: Math.round((sums[item.id] || 0) * item.rate),
    }))
    .filter((l) => l.qty > 0);
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { customer, lines, total };
}

const app = express();
app.use(express.json({ limit: '20mb' }));

function err(res, status, message) {
  return res.status(status).json({ error: message });
}

app.get('/api/shop', (req, res) => res.json(db.shop));
app.put('/api/shop', (req, res) => {
  db.shop = { ...db.shop, ...req.body };
  save();
  res.json(db.shop);
});

app.get('/api/items', (req, res) => res.json(db.items));
app.post('/api/items', (req, res) => {
  const { name, unit, rate, short } = req.body;
  if (!name) return err(res, 400, 'Item name required');
  const item = { id: randomUUID(), name: String(name).toUpperCase(), unit: String(unit || 'PER UNIT').toUpperCase(), rate: Number(rate) || 0, short: String(short || name).toUpperCase() };
  db.items.push(item);
  save();
  res.json(item);
});
app.put('/api/items/:id', (req, res) => {
  const item = db.items.find((i) => i.id === req.params.id);
  if (!item) return err(res, 404, 'Item not found');
  Object.assign(item, {
    name: req.body.name != null ? String(req.body.name).toUpperCase() : item.name,
    unit: req.body.unit != null ? String(req.body.unit).toUpperCase() : item.unit,
    rate: req.body.rate != null ? Number(req.body.rate) : item.rate,
    short: req.body.short != null ? String(req.body.short).toUpperCase() : item.short,
  });
  save();
  res.json(item);
});
app.delete('/api/items/:id', (req, res) => {
  if (db.invoices.some((inv) => inv.lines.some((l) => l.itemId === req.params.id))) {
    return err(res, 400, 'Cannot delete: item is used in saved invoices');
  }
  db.items = db.items.filter((i) => i.id !== req.params.id);
  db.entries = db.entries.filter((e) => e.itemId !== req.params.id);
  save();
  res.json({ ok: true });
});

app.get('/api/customers', (req, res) => res.json(db.customers));
app.post('/api/customers', (req, res) => {
  const { name, place } = req.body;
  if (!name) return err(res, 400, 'Customer name required');
  const customer = { id: randomUUID(), name: String(name).toUpperCase(), place: String(place || '').toUpperCase() };
  db.customers.push(customer);
  save();
  res.json(customer);
});
app.put('/api/customers/:id', (req, res) => {
  const customer = db.customers.find((c) => c.id === req.params.id);
  if (!customer) return err(res, 404, 'Customer not found');
  Object.assign(customer, {
    name: req.body.name != null ? String(req.body.name).toUpperCase() : customer.name,
    place: req.body.place != null ? String(req.body.place).toUpperCase() : customer.place,
  });
  save();
  res.json(customer);
});
app.delete('/api/customers/:id', (req, res) => {
  if (db.invoices.some((inv) => inv.customerId === req.params.id)) {
    return err(res, 400, 'Cannot delete: customer has saved invoices');
  }
  db.customers = db.customers.filter((c) => c.id !== req.params.id);
  db.entries = db.entries.filter((e) => e.customerId !== req.params.id);
  save();
  res.json({ ok: true });
});

app.get('/api/entries', (req, res) => {
  let list = db.entries;
  if (req.query.date) list = list.filter((e) => e.date === req.query.date);
  if (req.query.customerId) list = list.filter((e) => e.customerId === req.query.customerId);
  res.json(list);
});
app.post('/api/entries/bulk', (req, res) => {
  const { date, rows } = req.body;
  if (!date) return err(res, 400, 'Date required');
  if (!Array.isArray(rows)) return err(res, 400, 'rows array required');
  for (const r of rows) {
    const qty = Number(r.qty) || 0;
    const existing = db.entries.find(
      (e) => e.date === date && e.customerId === r.customerId && e.itemId === r.itemId
    );
    if (qty > 0) {
      if (existing) existing.qty = qty;
      else db.entries.push({ id: randomUUID(), date, customerId: r.customerId, itemId: r.itemId, qty });
    } else if (existing) {
      db.entries = db.entries.filter((e) => e.id !== existing.id);
    }
  }
  save();
  res.json(db.entries.filter((e) => e.date === date));
});

app.get('/api/invoices', (req, res) => {
  const sorted = [...db.invoices].sort((a, b) => b.invoiceNo - a.invoiceNo);
  res.json(sorted);
});
app.get('/api/invoices/preview', (req, res) => {
  const { customerId, from, to } = req.query;
  if (!customerId || !from || !to) return err(res, 400, 'customerId, from, to required');
  const { customer, lines, total } = computeInvoice(customerId, from, to);
  res.json({ customer, lines, total, totalWords: '', invoiceNo: db.nextInvoiceNo, date: new Date().toISOString().slice(0, 10) });
});
app.post('/api/invoices/generate', (req, res) => {
  const { customerId, from, to, date, pdf } = req.body;
  if (!customerId || !from || !to) return err(res, 400, 'customerId, from, to required');
  const { customer, lines, total } = computeInvoice(customerId, from, to);
  if (!lines.length) return err(res, 400, 'No supply recorded for this period');
  const invoice = {
    id: randomUUID(),
    invoiceNo: db.nextInvoiceNo,
    customerId,
    customerName: customer.name,
    place: customer.place,
    date: date || new Date().toISOString().slice(0, 10),
    from,
    to,
    lines,
    total,
    totalWords: req.body.totalWords || '',
    createdAt: new Date().toISOString(),
  };
  db.nextInvoiceNo += 1;
  db.invoices.push(invoice);
  if (pdf) {
    fs.mkdirSync(INVOICES_DIR, { recursive: true });
    const fname = `INV-${String(invoice.invoiceNo).padStart(4, '0')}-${customer.short || customer.name.slice(0, 10)}-${invoice.date.replace(/-/g, '')}.pdf`;
    fs.writeFileSync(path.join(INVOICES_DIR, fname), Buffer.from(pdf, 'base64'));
    invoice.pdfPath = path.join('data', 'invoices', fname);
  }
  backup();
  save();
  res.json(invoice);
});
app.get('/api/invoices/next', (req, res) => {
  res.json({ nextInvoiceNo: db.nextInvoiceNo });
});
app.post('/api/invoices/instant', (req, res) => {
  const { customerId, customerName, place, date, lines, totalWords, pdf, invoiceNumber, from, to } = req.body;
  let name = customerName;
  let placeText = place || '';
  if (customerId) {
    const customer = db.customers.find((c) => c.id === customerId);
    if (!customer) return err(res, 400, 'Customer not found');
    name = customer.name;
    placeText = customer.place || placeText;
  }
  if (!name || !String(name).trim()) return err(res, 400, 'Customer required');
  if (!Array.isArray(lines) || !lines.length) return err(res, 400, 'Add at least one line item');
  const clean = lines
    .map((l) => {
      const rate = Number(l.rate) || 0;
      const qty = Number(l.qty) || 0;
      return {
        description: String(l.description || '').toUpperCase().trim(),
        period: String(l.period || '').trim(),
        unit: String(l.unit || 'PER UNIT').toUpperCase(),
        rate,
        qty,
        amount: Math.round(rate * qty),
      };
    })
    .filter((l) => l.description && l.qty > 0);
  if (!clean.length) return err(res, 400, 'No valid line items');
  const total = clean.reduce((s, l) => s + l.amount, 0);

  let invNo = db.nextInvoiceNo;
  if (invoiceNumber != null && !isNaN(Number(invoiceNumber))) {
    invNo = Number(invoiceNumber);
    db.nextInvoiceNo = Math.max(db.nextInvoiceNo, invNo + 1);
  } else {
    db.nextInvoiceNo += 1;
  }

  const invoice = {
    id: randomUUID(),
    invoiceNo: invNo,
    customerId: customerId || null,
    customerName: String(name).toUpperCase(),
    place: placeText,
    date: date || new Date().toISOString().slice(0, 10),
    from: from || null,
    to: to || null,
    lines: clean,
    total,
    totalWords: totalWords || '',
    createdAt: new Date().toISOString(),
    instant: true,
  };
  db.invoices.push(invoice);
  if (pdf) {
    fs.mkdirSync(INVOICES_DIR, { recursive: true });
    const safe = String(name).replace(/[^a-z0-9]+/gi, '').slice(0, 12) || 'CUSTOMER';
    const fname = `INV-${String(invoice.invoiceNo).padStart(4, '0')}-${safe}-${invoice.date.replace(/-/g, '')}.pdf`;
    fs.writeFileSync(path.join(INVOICES_DIR, fname), Buffer.from(pdf, 'base64'));
    invoice.pdfPath = path.join('data', 'invoices', fname);
  }
  backup();
  save();
  res.json(invoice);
});
app.delete('/api/invoices/:id', (req, res) => {
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv) return err(res, 404, 'Invoice not found');
  if (inv.pdfPath) {
    try { fs.unlinkSync(path.join(__dirname, inv.pdfPath)); } catch {}
  }
  db.invoices = db.invoices.filter((i) => i.id !== req.params.id);
  save();
  res.json({ ok: true });
});

app.get('/api/dashboard', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const month = (req.query.month || today.slice(0, 7) + '-01').slice(0, 7);
  const itemMap = new Map(db.items.map((i) => [i.id, i]));

  const todayByCustomer = {};
  for (const e of db.entries) {
    if (e.date !== today) continue;
    todayByCustomer[e.customerId] = todayByCustomer[e.customerId] || {};
    todayByCustomer[e.customerId][e.itemId] = (todayByCustomer[e.customerId][e.itemId] || 0) + e.qty;
  }
  const todayRows = db.customers
    .filter((c) => todayByCustomer[c.id])
    .map((c) => ({
      customerId: c.id,
      name: c.name,
      items: Object.entries(todayByCustomer[c.id]).map(([itemId, qty]) => ({ itemId, name: itemMap.get(itemId)?.name || itemId, qty })),
    }));

  const monthSums = {};
  for (const e of db.entries) {
    if (!e.date.startsWith(month)) continue;
    monthSums[e.customerId] = monthSums[e.customerId] || {};
    monthSums[e.customerId][e.itemId] = (monthSums[e.customerId][e.itemId] || 0) + e.qty;
  }
  const monthRows = db.customers
    .map((c) => {
      const s = monthSums[c.id];
      if (!s) return null;
      let total = 0;
      const items = Object.entries(s).map(([itemId, qty]) => {
        const rate = itemMap.get(itemId)?.rate || 0;
        total += qty * rate;
        return { itemId, name: itemMap.get(itemId)?.name || itemId, qty };
      });
      return { customerId: c.id, name: c.name, items, total };
    })
    .filter(Boolean);

  const recentInvoices = [...db.invoices].sort((a, b) => b.invoiceNo - a.invoiceNo).slice(0, 5);
  res.json({ today, month, todayRows, monthRows, recentInvoices, customersCount: db.customers.length, itemsCount: db.items.length, totalInvoices: db.invoices.length });
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  if (/\.[a-z0-9]+$/i.test(req.path)) return res.status(404).send('Not found');
  if (fs.existsSync(distDir) && fs.existsSync(path.join(distDir, 'index.html'))) {
    return res.sendFile(path.join(distDir, 'index.html'));
  }
  next();
});

app.listen(PORT, () => {
  console.log(`Auto Bill server running at http://localhost:${PORT}`);
});
