import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Items({ notify }) {
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [unit, setUnit] = useState('');
  const [rate, setRate] = useState('');
  const [editing, setEditing] = useState(null);

  const load = () => api.getItems().then(setItems).catch((e) => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !rate) return;
    const payload = { name: name.trim(), short: short.trim() || name.trim(), unit: unit.trim() || 'PER UNIT', rate: Number(rate) };
    try {
      if (editing) {
        await api.updateItem(editing.id, payload);
        notify('Item updated');
      } else {
        await api.addItem(payload);
        notify('Item added');
      }
      setEditing(null); setName(''); setShort(''); setUnit(''); setRate('');
      load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const del = async (i) => {
    if (!confirm(`Delete ${i.name}?`)) return;
    try {
      await api.deleteItem(i.id);
      load();
      notify('Item deleted');
    } catch (err) { notify(err.message, 'error'); }
  };

  const startEdit = (i) => { setEditing(i); setName(i.name); setShort(i.short); setUnit(i.unit); setRate(i.rate); };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Items & Prices</h1>
          <div className="sub">Items you supply with their per-unit rates</div>
        </div>
      </div>

      <div className="card">
        <h3>{editing ? 'Edit Item' : 'Add Item'}</h3>
        <form className="inline-form" onSubmit={submit}>
          <div className="field" style={{ flex: 2, minWidth: 200 }}>
            <label>Item name (shown on bill)</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. COFFEE SUPPLYING" />
          </div>
          <div className="field">
            <label>Short label (entry table)</label>
            <input type="text" value={short} onChange={(e) => setShort(e.target.value)} placeholder="COFFEE" />
          </div>
          <div className="field">
            <label>Unit</label>
            <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="PER CUP" />
          </div>
          <div className="field">
            <label>Rate (₹)</label>
            <input type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="13" />
          </div>
          <button className="btn" type="submit">{editing ? 'Save changes' : 'Add item'}</button>
          {editing && <button className="btn ghost" type="button" onClick={() => { setEditing(null); setName(''); setShort(''); setUnit(''); setRate(''); }}>Cancel</button>}
        </form>
      </div>

      <div className="card">
        <table className="data">
          <thead><tr><th>Item</th><th>Short label</th><th>Rate</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td><strong>{i.name}</strong></td>
                <td>{i.short}</td>
                <td>₹ {i.rate} / {i.unit}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn ghost small" onClick={() => startEdit(i)}>Edit</button>{' '}
                  <button className="btn danger small" onClick={() => del(i)}>Delete</button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan="4" className="empty">No items yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
