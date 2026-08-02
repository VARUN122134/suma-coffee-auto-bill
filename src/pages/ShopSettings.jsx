import { useEffect, useState } from 'react';
import { api } from '../api';

export default function ShopSettings({ shop, setShop, notify }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shop) setForm({ ...shop });
  }, [shop]);

  if (!form) return <div className="card">Loading…</div>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api.saveShop(form);
      setShop(saved);
      notify('Shop details saved');
    } catch (e) { notify(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Shop Settings</h1>
          <div className="sub">These details appear on the top and bottom of every invoice</div>
        </div>
        <button className="btn" onClick={save} disabled={saving}>{saving ? 'Saving…' : '💾 Save'}</button>
      </div>

      <div className="card grid" style={{ maxWidth: 560 }}>
        <div className="field">
          <label>Shop name</label>
          <input type="text" value={form.name} onChange={set('name')} />
        </div>
        <div className="field">
          <label>Address</label>
          <textarea rows="3" value={form.address} onChange={set('address')} />
        </div>
        <div className="field">
          <label>Phone</label>
          <input type="tel" value={form.phone} onChange={set('phone')} placeholder="Optional" />
        </div>
        <div className="field">
          <label>GSTIN</label>
          <input type="text" value={form.gstin} onChange={set('gstin')} placeholder="Optional" />
        </div>
        <div className="field">
          <label>Footer text</label>
          <input type="text" value={form.footer} onChange={set('footer')} />
        </div>
      </div>
    </div>
  );
}
