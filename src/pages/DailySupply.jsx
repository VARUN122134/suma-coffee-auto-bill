import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function DailySupply({ notify }) {
  const [date, setDate] = useState(today());
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [values, setValues] = useState({});
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async (d) => {
    try {
      const [cust, itms, entries] = await Promise.all([
        api.getCustomers(),
        api.getItems(),
        api.getEntries({ date: d }),
      ]);
      setCustomers(cust);
      setItems(itms);
      const map = {};
      for (const e of entries) map[`${e.customerId}_${e.itemId}`] = String(e.qty);
      setValues(map);
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  useEffect(() => {
    load(date);
  }, [date]);

  const setVal = (custId, itemId, val) => {
    setValues((v) => ({ ...v, [`${custId}_${itemId}`]: val }));
    setSavedAt(null);
  };

  const save = async () => {
    const rows = [];
    for (const c of customers) {
      for (const i of items) {
        const qty = Number(values[`${c.id}_${i.id}`]);
        if (qty > 0) rows.push({ customerId: c.id, itemId: i.id, qty });
      }
    }
    setSaving(true);
    try {
      await api.saveEntriesBulk(date, rows);
      setSavedAt(new Date().toLocaleTimeString());
      notify('Supply saved for ' + date);
      const entries = await api.getEntries({ date });
      const map = {};
      for (const e of entries) map[`${e.customerId}_${e.itemId}`] = String(e.qty);
      setValues(map);
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const summary = useMemo(() => {
    const perItem = {};
    let grand = 0;
    for (const c of customers) {
      for (const i of items) {
        const qty = Number(values[`${c.id}_${i.id}`]) || 0;
        perItem[i.name] = (perItem[i.name] || 0) + qty;
        grand += qty;
      }
    }
    return { perItem, grand };
  }, [values, customers, items]);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Daily Supply Entry</h1>
          <div className="sub">Enter quantity of each item supplied to each customer</div>
        </div>
        <div className="toolbar">
          <div className="field">
            <label>Date</label>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <button className="btn" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : '💾 Save for this day'}
          </button>
        </div>
      </div>

      {savedAt && <div className="card" style={{ padding: 10, color: '#2f6f4f', fontWeight: 600 }}>✓ Saved at {savedAt}</div>}

      <div className="card">
        {items.length === 0 || customers.length === 0 ? (
          <div className="empty">Add items and customers first.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Customer</th>
                  {items.map((i) => (
                    <th key={i.id} title={`₹${i.rate}/${i.unit}`}>{i.short} <span className="muted">(₹{i.rate})</span></th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const rowTotal = items.reduce((s, i) => s + (Number(values[`${c.id}_${i.id}`]) || 0), 0);
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong> <span className="muted small">{c.place}</span></td>
                      {items.map((i) => (
                        <td key={i.id}>
                          <input
                            type="number"
                            min="0"
                            className="qty-input"
                            value={values[`${c.id}_${i.id}`] || ''}
                            placeholder="0"
                            onChange={(e) => setVal(c.id, i.id, e.target.value)}
                          />
                        </td>
                      ))}
                      <td><strong>{rowTotal}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 700, background: '#faf6f2' }}>
                  <td>Day Total</td>
                  {items.map((i) => <td key={i.id}>{summary.perItem[i.name] || 0}</td>)}
                  <td>{summary.grand}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
