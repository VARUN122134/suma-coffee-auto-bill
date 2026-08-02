import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { buildInvoicePdf } from '../lib/pdf';
import { downloadInvoice } from '../lib/invoiceActions';
import { numberToWordsIndian } from '../lib/numberToWords';

function periodDefaults() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const f = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: f(first), to: f(last) };
}

export default function Invoices({ notify, shop }) {
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [period, setPeriod] = useState(periodDefaults);
  const [invDate, setInvDate] = useState(new Date().toISOString().slice(0, 10));
  const [preview, setPreview] = useState(null);
  const [fromHistory, setFromHistory] = useState(false);
  const [blobUrl, setBlobUrl] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadInvoices = () => api.getInvoices().then(setInvoices).catch((e) => notify(e.message, 'error'));

  useEffect(() => {
    api.getCustomers().then(setCustomers).catch((e) => notify(e.message, 'error'));
    loadInvoices();
  }, []);

  const previewObj = useMemo(() => {
    if (!preview || !shop) return null;
    return {
      ...preview,
      totalWords: numberToWordsIndian(preview.total),
      date: invDate,
    };
  }, [preview, shop, invDate]);

  const doPreview = async () => {
    if (!customerId) return notify('Select a customer', 'error');
    try {
      const res = await api.previewInvoice(customerId, period.from, period.to);
      setPreview(res);
      setFromHistory(false);
      notify('Bill preview ready');
    } catch (e) { notify(e.message, 'error'); }
  };

  useEffect(() => {
    if (!previewObj) { setBlobUrl(null); return; }
    const doc = buildInvoicePdf(shop, previewObj);
    const url = doc.output('bloburl');
    setBlobUrl(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [previewObj]);

  const generate = async () => {
    if (!previewObj) return;
    setSaving(true);
    try {
      const doc = buildInvoicePdf(shop, previewObj);
      const dataUri = doc.output('datauristring');
      const pdf = dataUri.split(',')[1];
      const inv = await api.generateInvoice({
        customerId,
        from: period.from,
        to: period.to,
        date: invDate,
        totalWords: previewObj.totalWords,
        pdf,
      });
      notify(`Invoice #${inv.invoiceNo} generated & saved`);
      setPreview(null);
      loadInvoices();
    } catch (e) { notify(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const view = (inv) => {
    setCustomerId(inv.customerId);
    setPeriod({ from: inv.from, to: inv.to });
    setInvDate(inv.date);
    setPreview(inv);
    setFromHistory(true);
  };

  const del = async (inv) => {
    if (!confirm(`Delete invoice #${inv.invoiceNo}?`)) return;
    try {
      await api.deleteInvoice(inv.id);
      notify('Invoice deleted');
      loadInvoices();
    } catch (e) { notify(e.message, 'error'); }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Generate Bill</h1>
          <div className="sub">Create a PDF invoice for a customer for any period</div>
        </div>
      </div>

      <div className="card">
        <h3>Bill details</h3>
        <form
          className="inline-form"
          onSubmit={(e) => { e.preventDefault(); doPreview(); }}
        >
          <div className="field" style={{ minWidth: 260, flex: 1 }}>
            <label>Customer</label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Supply from</label>
            <input type="date" value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} />
          </div>
          <div className="field">
            <label>Supply to</label>
            <input type="date" value={period.to} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} />
          </div>
          <div className="field">
            <label>Invoice date</label>
            <input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} />
          </div>
          <button className="btn" type="submit">👁 Preview bill</button>
          {previewObj && !fromHistory && (
            <button className="btn" type="button" onClick={generate} disabled={saving}>
              {saving ? 'Saving…' : `📄 Generate Invoice #${previewObj.invoiceNo} & Save`}
            </button>
          )}
          {previewObj && fromHistory && (
            <button className="btn ghost" type="button" onClick={() => shop && downloadInvoice(shop, previewObj)}>⬇ Download PDF</button>
          )}
        </form>
      </div>

      {previewObj && (
        <div className="two-col">
          <div className="card">
            <h3>Summary — Invoice #{previewObj.invoiceNo} {fromHistory && <span className="badge">saved</span>}</h3>
            <table className="data">
              <thead><tr><th>Description</th><th>Rate</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {previewObj.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.description} <span className="muted small">{l.period}</span></td>
                    <td>₹ {l.rate}/{l.unit}</td>
                    <td>{l.qty}</td>
                    <td style={{ textAlign: 'right' }}>₹ {l.amount.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
                {previewObj.lines.length === 0 && <tr><td colSpan="4" className="empty">No supply in this period.</td></tr>}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 700 }}>
                  <td colSpan="3">TOTAL</td>
                  <td style={{ textAlign: 'right' }}>₹ {previewObj.total.toLocaleString('en-IN')}</td>
                </tr>
              </tfoot>
            </table>
            <p className="muted small" style={{ marginTop: 10 }}>{previewObj.totalWords}</p>
          </div>
          <div className="card">
            <h3>PDF preview</h3>
            {blobUrl ? (
              <iframe title="bill" src={blobUrl} style={{ width: '100%', height: 560, border: '1px solid var(--line)', borderRadius: 8 }} />
            ) : (
              <div className="empty">Preview will appear here.</div>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <h3>Invoice history</h3>
        <table className="data">
          <thead><tr><th>No</th><th>Customer</th><th>Date</th><th>Period</th><th style={{ textAlign: 'right' }}>Amount</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td><strong>#{inv.invoiceNo}</strong></td>
                <td>{inv.customerName}</td>
                <td>{inv.date}</td>
                <td className="muted">{inv.from} → {inv.to}</td>
                <td style={{ textAlign: 'right', fontWeight: 700 }}>₹ {inv.total.toLocaleString('en-IN')}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn ghost small" onClick={() => view(inv)}>View</button>{' '}
                  <button className="btn small" onClick={() => shop && downloadInvoice(shop, inv)}>PDF</button>{' '}
                  <button className="btn danger small" onClick={() => del(inv)}>Delete</button>
                </td>
              </tr>
            ))}
            {invoices.length === 0 && <tr><td colSpan="6" className="empty">No invoices yet. Create your first bill above.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
