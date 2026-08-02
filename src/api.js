import { localApi } from './lib/localDb';

async function req(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}

const serverApi = {
  getShop: () => req('GET', '/api/shop'),
  saveShop: (shop) => req('PUT', '/api/shop', shop),
  getItems: () => req('GET', '/api/items'),
  addItem: (item) => req('POST', '/api/items', item),
  updateItem: (id, item) => req('PUT', `/api/items/${id}`, item),
  deleteItem: (id) => req('DELETE', `/api/items/${id}`),
  getCustomers: () => req('GET', '/api/customers'),
  addCustomer: (c) => req('POST', '/api/customers', c),
  updateCustomer: (id, c) => req('PUT', `/api/customers/${id}`, c),
  deleteCustomer: (id) => req('DELETE', `/api/customers/${id}`),
  getEntries: (query = {}) => {
    const qs = new URLSearchParams(query).toString();
    return req('GET', `/api/entries${qs ? '?' + qs : ''}`);
  },
  saveEntriesBulk: (date, rows) => req('POST', '/api/entries/bulk', { date, rows }),
  getInvoices: () => req('GET', '/api/invoices'),
  nextInvoiceNo: () => req('GET', '/api/invoices/next'),
  previewInvoice: (customerId, from, to) => req('GET', `/api/invoices/preview?customerId=${customerId}&from=${from}&to=${to}`),
  generateInvoice: (payload) => req('POST', '/api/invoices/generate', payload),
  generateInstantInvoice: (payload) => req('POST', '/api/invoices/instant', payload),
  deleteInvoice: (id) => req('DELETE', `/api/invoices/${id}`),
  getDashboard: (month) => req('GET', `/api/dashboard${month ? '?month=' + month : ''}`),
};

const STANDALONE = import.meta.env.VITE_STANDALONE === 'true';

export const api = STANDALONE ? localApi : serverApi;
