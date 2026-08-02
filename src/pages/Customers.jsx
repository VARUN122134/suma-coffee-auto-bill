import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Customers({ notify }) {
  const [customers, setCustomers] = useState([]);
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [editing, setEditing] = useState(null);

  const load = () => api.getCustomers().then(setCustomers).catch((e) => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await api.addCustomer({ name: name.trim(), place: place.trim() });
      setName(''); setPlace('');
      load();
      notify('Customer added');
    } catch (err) { notify(err.message, 'error'); }
  };

  const update = async (e) => {
    e.preventDefault();
    try {
      await api.updateCustomer(editing.id, { name: name.trim(), place: place.trim() });
      setEditing(null); setName(''); setPlace('');
      load();
      notify('Customer updated');
    } catch (err) { notify(err.message, 'error'); }
  };

  const del = async (c) => {
    if (!confirm(`Delete ${c.name}?`)) return;
    try {
      await api.deleteCustomer(c.id);
      load();
      notify('Customer deleted');
    } catch (err) { notify(err.message, 'error'); }
  };

  const startEdit = (c) => { setEditing(c); setName(c.name); setPlace(c.place); };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Customers</h1>
          <div className="sub">Customers you supply to every day</div>
        </div>
      </div>

      <div className="card">
        <h3>{editing ? 'Edit Customer' : 'Add Customer'}</h3>
        <form className="inline-form" onSubmit={editing ? update : add}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label>Customer name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. ADVANCED ENGINEERING SERVICES" />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 160 }}>
            <label>Place</label>
            <input type="text" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. TRICHY." />
          </div>
          <button className="btn" type="submit">{editing ? 'Save changes' : 'Add customer'}</button>
          {editing && <button className="btn ghost" type="button" onClick={() => { setEditing(null); setName(''); setPlace(''); }}>Cancel</button>}
        </form>
      </div>

      <div className="card">
        <table className="data">
          <thead><tr><th>Name</th><th>Place</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td className="muted">{c.place || '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn ghost small" onClick={() => startEdit(c)}>Edit</button>{' '}
                  <button className="btn danger small" onClick={() => del(c)}>Delete</button>
                </td>
              </tr>
            ))}
            {customers.length === 0 && <tr><td colSpan="3" className="empty">No customers yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
