import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { buildInvoicePdf } from '../lib/pdf';
import { downloadInvoice, printInvoice } from '../lib/invoiceActions';
import { numberToWordsIndian } from '../lib/numberToWords';

let keySeq = 0;
const newKey = () => ++keySeq;

export default function InstantBill({ notify, shop }) {
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [other, setOther] = useState(false);
  const [otherName, setOtherName] = useState('');
  const [otherPlace, setOtherPlace] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState([]);
  const [invNo, setInvNo] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [blobUrl, setBlobUrl] = useState(null);

  useEffect(() => {
    api.getCustomers().then(setCustomers).catch((e) => notify(e.message, 'error'));
    api.getItems().then(setItems).catch((e) => notify(e.message, 'error'));
    api.nextInvoiceNo().then((r) => {
      setInvNo(r.nextInvoiceNo);
    }).catch((e) => notify(e.message, 'error'));
  }, []);

  const addRow = (item) => {
    if (item) {
      setRows((r) => [...r, { key: newKey(), itemId: item.id, description: item.name, unit: item.unit, rate: item.rate, qty: '' }]);
    } else {
      setRows((r) => [...r, { key: newKey(), itemId: null, description: '', unit: 'PER UNIT', rate: '', qty: '' }]);
    }
  };

  const updateRow = (key, patch) => setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const onItemSelect = (key, itemId) => {
    const item = items.find((i) => i.id === itemId);
    updateRow(key, item ? { itemId, description: item.name, unit: item.unit, rate: item.rate } : { itemId: null, description: '', unit: 'PER UNIT', rate: '' });
  };

  const removeRow = (key) => setRows((r) => r.filter((row) => row.key !== key));

  const lines = useMemo(
    () =>
      rows
        .map((row) => ({
          description: row.description.trim().toUpperCase(),
          period: '',
          unit: row.unit.trim().toUpperCase() || 'PER UNIT',
          rate: Number(row.rate) || 0,
          qty: Number(row.qty) || 0,
          amount: Math.round((Number(row.rate) || 0) * (Number(row.qty) || 0)),
        }))
        .filter((l) => l.description && l.qty > 0),
    [rows]
  );

  const total = lines.reduce((s, l) => s + l.amount, 0);
  const totalWords = numberToWordsIndian(total);

  const previewObj = useMemo(() => {
    if (!shop || !customerId && !(other && otherName.trim())) return null;
    const custName = customerId
      ? (customers.find((c) => c.id === customerId)?.name || '')
      : otherName.trim().toUpperCase();
    const place = customerId
      ? (customers.find((c) => c.id === customerId)?.place || '')
      : otherPlace.trim().toUpperCase();
    return {
      invoiceNo: invNo,
      date,
      customerName: custName,
      place,
      from: fromDate || null,
      to: toDate || null,
      lines,
      total,
      totalWords,
    };
  }, [shop, customerId, other, otherName, otherPlace, customers, date, lines, total, totalWords, invNo, fromDate, toDate]);

  useEffect(() => {
    if (!previewObj) { setBlobUrl(null); return; }
    const doc = buildInvoicePdf(shop, previewObj);
    const url = doc.output('bloburl');
    setBlobUrl(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [previewObj]);

  const generate = async () => {
    if (!previewObj) return notify('Complete the customer and line items', 'error');
    setSaving(true);
    try {
      const doc = buildInvoicePdf(shop, previewObj);
      const dataUri = doc.output('datauristring');
      const pdf = dataUri.split(',')[1];
      const inv = await api.generateInstantInvoice({
        customerId: customerId || null,
        customerName: customerId ? undefined : otherName.trim().toUpperCase(),
        place: customerId ? undefined : otherPlace.trim(),
        date,
        from: fromDate || null,
        to: toDate || null,
        invoiceNumber: invNo,
        lines,
        totalWords,
        pdf,
      });
      notify(`Instant invoice #${inv.invoiceNo} generated & saved`);
      setInvNo((n) => n + 1);
      setRows([]);
      setFromDate('');
      setToDate('');
    } catch (e) { notify(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const loadSample = () => {
    setRows([
      { key: newKey(), itemId: 'it-coffee', description: 'COFFEE SUPPLYING', unit: 'PER CUP', rate: 13, qty: 120 },
      { key: newKey(), itemId: 'it-snacks', description: 'SNACKS', unit: 'PER PCS', rate: 8, qty: 40 },
      { key: newKey(), itemId: null, description: 'FILTER COFFEE POWDER 500G', unit: 'PER PACK', rate: 45, qty: 2 },
    ]);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Instant Bill Generator</h1>
          <div className="sub">Create a bill on the spot — no daily entries needed</div>
        </div>
        <div className="toolbar">
          <button className="btn ghost" type="button" onClick={loadSample}>🎲 Load sample</button>
          {previewObj && <button className="btn" type="button" onClick={generate} disabled={saving}>{saving ? 'Saving…' : `📄 Generate Invoice #${invNo} & Save`}</button>}
        </div>
      </div>

      <div className="card">
        <h3>Bill details</h3>
        <div className="inline-form">
          <div className="field" style={{ minWidth: 260, flex: 1 }}>
            <label>Customer</label>
            <select value={other ? '__other__' : customerId} onChange={(e) => { const v = e.target.value; if (v === '__other__') { setOther(true); setCustomerId(''); } else { setOther(false); setCustomerId(v); } }}>
              <option value="">— Select customer —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="__other__">Other / Walk-in…</option>
            </select>
          </div>
          {other && (
            <>
              <div className="field" style={{ flex: 1, minWidth: 200 }}>
                <label>Customer name</label>
                <input type="text" value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="e.g. MURUGAN TEA STALL" />
              </div>
              <div className="field">
                <label>Place</label>
                <input type="text" value={otherPlace} onChange={(e) => setOtherPlace(e.target.value)} placeholder="e.g. TRICHY." />
              </div>
            </>
          )}
          <div className="field">
            <label>Invoice date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Invoice No</label>
            <input type="number" min="1" style={{ width: 90 }} value={invNo || ''} onChange={(e) => setInvNo(Number(e.target.value) || 0)} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="page-head" style={{ marginBottom: 12 }}>
          <h3>Line items</h3>
          <div className="toolbar">
            <button className="btn ghost small" type="button" onClick={() => addRow()}>＋ Custom line</button>
            {items.map((i) => (
              <button key={i.id} className="btn ghost small" type="button" onClick={() => addRow(i)}>＋ {i.short}</button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="empty">Add line items using the buttons above.</div>
        ) : (
          <table className="data">
            <thead>
              <tr><th>Item</th><th>Description</th><th>Unit</th><th>Rate (₹)</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const amount = Math.round((Number(row.rate) || 0) * (Number(row.qty) || 0));
                return (
                  <tr key={row.key}>
                    <td>
                      <select value={row.itemId || ''} onChange={(e) => onItemSelect(row.key, e.target.value)}>
                        <option value="">Custom…</option>
                        {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                      </select>
                    </td>
                    <td><input type="text" style={{ width: '100%', minWidth: 150 }} value={row.description} placeholder="Description" onChange={(e) => updateRow(row.key, { description: e.target.value })} /></td>
                    <td><input type="text" style={{ width: 90 }} value={row.unit} onChange={(e) => updateRow(row.key, { unit: e.target.value })} /></td>
                    <td><input type="number" min="0" step="0.01" style={{ width: 80 }} value={row.rate} onChange={(e) => updateRow(row.key, { rate: e.target.value })} /></td>
                    <td><input type="number" min="0" style={{ width: 80 }} value={row.qty} onChange={(e) => updateRow(row.key, { qty: e.target.value })} /></td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>₹ {amount.toLocaleString('en-IN')}</td>
                    <td><button className="btn danger small" type="button" onClick={() => removeRow(row.key)}>✕</button></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 800, background: '#faf6f2' }}>
                <td colSpan="5">TOTAL</td>
                <td style={{ textAlign: 'right' }}>₹ {total.toLocaleString('en-IN')}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
        {rows.length > 0 && <p className="muted small" style={{ marginTop: 10 }}>{totalWords}</p>}

        <div className="inline-form" style={{ marginTop: 16 }}>
          <div className="field">
            <label>From (period)</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="field">
            <label>To (period)</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <p className="muted small" style={{ alignSelf: 'center', marginLeft: 8 }}>
            Optional — printed as "Period" on the bill.
          </p>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3>{previewObj ? `Preview — Invoice #${previewObj.invoiceNo}` : 'Preview'}</h3>
          {previewObj ? (
            <>
              <p><strong>{previewObj.customerName}</strong> {previewObj.place && <span className="muted">{previewObj.place}</span>}</p>
              <table className="data" style={{ marginTop: 10 }}>
                <thead><tr><th>Description</th><th>Rate</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
                <tbody>
                  {previewObj.lines.map((l, i) => (
                    <tr key={i}>
                      <td>{l.description}</td>
                      <td>₹ {l.rate}/{l.unit}</td>
                      <td>{l.qty}</td>
                      <td style={{ textAlign: 'right' }}>₹ {l.amount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ fontWeight: 700 }}>
                    <td colSpan="3">TOTAL</td>
                    <td style={{ textAlign: 'right' }}>₹ {previewObj.total.toLocaleString('en-IN')}</td>
                  </tr>
                </tfoot>
              </table>
              <p className="muted small" style={{ marginTop: 10 }}>{previewObj.totalWords}</p>
              <button className="btn ghost small" type="button" style={{ marginTop: 10 }} onClick={() => downloadInvoice(shop, previewObj)}>⬇ Download preview PDF</button>
              <button className="btn ghost small" type="button" style={{ marginTop: 10 }} onClick={() => printInvoice(shop, previewObj)}>🖨 Print</button>
            </>
          ) : (
            <div className="empty">Select a customer and add line items to preview the bill.</div>
          )}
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
    </div>
  );
}
