import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import Dashboard from './pages/Dashboard';
import DailySupply from './pages/DailySupply';
import Customers from './pages/Customers';
import Items from './pages/Items';
import InstantBill from './pages/InstantBill';
import Invoices from './pages/Invoices';
import ShopSettings from './pages/ShopSettings';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: '▦' },
  { key: 'supply', label: 'Daily Supply', icon: '☕' },
  { key: 'instant', label: 'Instant Bill', icon: '⚡' },
  { key: 'customers', label: 'Customers', icon: '👥' },
  { key: 'items', label: 'Items & Prices', icon: '🏷️' },
  { key: 'invoices', label: 'Invoices', icon: '🧾' },
  { key: 'shop', label: 'Shop Settings', icon: '⚙️' },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [shop, setShop] = useState(null);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((msg, type = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  useEffect(() => {
    api.getShop().then(setShop).catch((e) => notify(e.message, 'error'));
  }, []);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <div className="cup">☕ {shop ? shop.name : 'AUTO BILL'}</div>
          <div className="sub">Coffee Shop Billing</div>
        </div>
        <nav>
          {NAV.map((n) => (
            <a key={n.key} className={page === n.key ? 'active' : ''} onClick={() => setPage(n.key)}>
              <span>{n.icon}</span> {n.label}
            </a>
          ))}
        </nav>
        <div className="foot">Data stored locally in data\db.json</div>
      </aside>
      <main className="content">
        {page === 'dashboard' && <Dashboard notify={notify} />}
        {page === 'supply' && <DailySupply notify={notify} />}
        {page === 'instant' && <InstantBill notify={notify} shop={shop} />}
        {page === 'customers' && <Customers notify={notify} />}
        {page === 'items' && <Items notify={notify} />}
        {page === 'invoices' && <Invoices notify={notify} shop={shop} />}
        {page === 'shop' && <ShopSettings shop={shop} setShop={setShop} notify={notify} />}
      </main>
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>{t.msg}</div>
        ))}
      </div>
    </div>
  );
}
