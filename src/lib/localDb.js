const STORAGE_KEY = 'autoBillDb';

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
  nextInvoiceNo: 1,
};

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
}

let db = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)); } catch {}
  return fresh;
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch {}
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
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

export const localApi = {
  getShop: async () => ({ ...db.shop }),

  saveShop: async (shop) => {
    db.shop = { ...db.shop, ...shop };
    save();
    return { ...db.shop };
  },

  getItems: async () => [...db.items],

  addItem: async ({ name, unit, rate, short }) => {
    if (!name) throw new Error('Item name required');
    const item = {
      id: uid(),
      name: String(name).toUpperCase(),
      unit: String(unit || 'PER UNIT').toUpperCase(),
      rate: Number(rate) || 0,
      short: String(short || name).toUpperCase(),
    };
    db.items.push(item);
    save();
    return item;
  },

  updateItem: async (id, body) => {
    const item = db.items.find((i) => i.id === id);
    if (!item) throw new Error('Item not found');
    Object.assign(item, {
      name: body.name != null ? String(body.name).toUpperCase() : item.name,
      unit: body.unit != null ? String(body.unit).toUpperCase() : item.unit,
      rate: body.rate != null ? Number(body.rate) : item.rate,
      short: body.short != null ? String(body.short).toUpperCase() : item.short,
    });
    save();
    return item;
  },

  deleteItem: async (id) => {
    if (db.invoices.some((inv) => inv.lines.some((l) => l.itemId === id))) {
      throw new Error('Cannot delete: item is used in saved invoices');
    }
    db.items = db.items.filter((i) => i.id !== id);
    db.entries = db.entries.filter((e) => e.itemId !== id);
    save();
    return { ok: true };
  },

  getCustomers: async () => [...db.customers],

  addCustomer: async ({ name, place }) => {
    if (!name) throw new Error('Customer name required');
    const customer = { id: uid(), name: String(name).toUpperCase(), place: String(place || '').toUpperCase() };
    db.customers.push(customer);
    save();
    return customer;
  },

  updateCustomer: async (id, body) => {
    const customer = db.customers.find((c) => c.id === id);
    if (!customer) throw new Error('Customer not found');
    Object.assign(customer, {
      name: body.name != null ? String(body.name).toUpperCase() : customer.name,
      place: body.place != null ? String(body.place).toUpperCase() : customer.place,
    });
    save();
    return customer;
  },

  deleteCustomer: async (id) => {
    if (db.invoices.some((inv) => inv.customerId === id)) {
      throw new Error('Cannot delete: customer has saved invoices');
    }
    db.customers = db.customers.filter((c) => c.id !== id);
    db.entries = db.entries.filter((e) => e.customerId !== id);
    save();
    return { ok: true };
  },

  getEntries: async (query = {}) => {
    let list = db.entries;
    if (query.date) list = list.filter((e) => e.date === query.date);
    if (query.customerId) list = list.filter((e) => e.customerId === query.customerId);
    return [...list];
  },

  saveEntriesBulk: async (date, rows) => {
    if (!date) throw new Error('Date required');
    if (!Array.isArray(rows)) throw new Error('rows array required');
    for (const r of rows) {
      const qty = Number(r.qty) || 0;
      const existing = db.entries.find(
        (e) => e.date === date && e.customerId === r.customerId && e.itemId === r.itemId
      );
      if (qty > 0) {
        if (existing) existing.qty = qty;
        else db.entries.push({ id: uid(), date, customerId: r.customerId, itemId: r.itemId, qty });
      } else if (existing) {
        db.entries = db.entries.filter((e) => e.id !== existing.id);
      }
    }
    save();
    return db.entries.filter((e) => e.date === date);
  },

  getInvoices: async () => [...db.invoices].sort((a, b) => b.invoiceNo - a.invoiceNo),

  nextInvoiceNo: async () => ({ nextInvoiceNo: db.nextInvoiceNo }),

  previewInvoice: async (customerId, from, to) => {
    if (!customerId || !from || !to) throw new Error('customerId, from, to required');
    const { customer, lines, total } = computeInvoice(customerId, from, to);
    return { customer, lines, total, totalWords: '', invoiceNo: db.nextInvoiceNo, date: todayISO() };
  },

  generateInvoice: async ({ customerId, from, to, date, totalWords }) => {
    if (!customerId || !from || !to) throw new Error('customerId, from, to required');
    const { customer, lines, total } = computeInvoice(customerId, from, to);
    if (!lines.length) throw new Error('No supply recorded for this period');
    const invoice = {
      id: uid(),
      invoiceNo: db.nextInvoiceNo,
      customerId,
      customerName: customer.name,
      place: customer.place,
      date: date || todayISO(),
      from,
      to,
      lines,
      total,
      totalWords: totalWords || '',
      createdAt: new Date().toISOString(),
    };
    db.nextInvoiceNo += 1;
    db.invoices.push(invoice);
    save();
    return invoice;
  },

  generateInstantInvoice: async ({ customerId, customerName, place, date, lines, totalWords, invoiceNumber, from, to }) => {
    let name = customerName;
    let placeText = place || '';
    if (customerId) {
      const customer = db.customers.find((c) => c.id === customerId);
      if (!customer) throw new Error('Customer not found');
      name = customer.name;
      placeText = customer.place || placeText;
    }
    if (!name || !String(name).trim()) throw new Error('Customer required');
    if (!Array.isArray(lines) || !lines.length) throw new Error('Add at least one line item');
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
    if (!clean.length) throw new Error('No valid line items');
    const total = clean.reduce((s, l) => s + l.amount, 0);

    let invNo = db.nextInvoiceNo;
    if (invoiceNumber != null && !isNaN(Number(invoiceNumber))) {
      invNo = Number(invoiceNumber);
      db.nextInvoiceNo = Math.max(db.nextInvoiceNo, invNo + 1);
    } else {
      db.nextInvoiceNo += 1;
    }

    const invoice = {
      id: uid(),
      invoiceNo: invNo,
      customerId: customerId || null,
      customerName: String(name).toUpperCase(),
      place: placeText,
      date: date || todayISO(),
      from: from || null,
      to: to || null,
      lines: clean,
      total,
      totalWords: totalWords || '',
      createdAt: new Date().toISOString(),
      instant: true,
    };
    db.invoices.push(invoice);
    save();
    return invoice;
  },

  deleteInvoice: async (id) => {
    db.invoices = db.invoices.filter((i) => i.id !== id);
    save();
    return { ok: true };
  },

  getDashboard: async (month) => {
    const today = todayISO();
    const m = (month || today.slice(0, 7) + '-01').slice(0, 7);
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
      if (!e.date.startsWith(m)) continue;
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
    return {
      today,
      month: m,
      todayRows,
      monthRows,
      recentInvoices,
      customersCount: db.customers.length,
      itemsCount: db.items.length,
      totalInvoices: db.invoices.length,
    };
  },
};
