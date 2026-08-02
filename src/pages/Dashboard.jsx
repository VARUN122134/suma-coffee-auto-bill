import { useEffect, useState } from 'react';
import { api } from '../api';

function monthLabel(m) {
  const [y, mo] = m.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[Number(mo) - 1]} ${y}`;
}

export default function Dashboard({ notify }) {
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [data, setData] = useState(null);

  useEffect(() => {
    api.getDashboard(month).then(setData).catch((e) => notify(e.message, 'error'));
  }, [month]);

  if (!data) return <div className="card">Loading…</div>;

  const todayQty = data.todayRows.reduce((s, r) => s + r.items.reduce((a, i) => a + i.qty, 0), 0);
  const monthTotal = data.monthRows.reduce((s, r) => s + r.total, 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <div className="sub">Overview of today's supply and {monthLabel(month)} billing</div>
        </div>
        <div className="field">
          <label>Month</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>

      <div className="stat-row">
        <div className="stat"><div className="num">{data.customersCount}</div><div className="lbl">Customers</div></div>
        <div className="stat"><div className="num">{data.itemsCount}</div><div className="lbl">Items</div></div>
        <div className="stat"><div className="num">{data.totalInvoices}</div><div className="lbl">Invoices issued</div></div>
        <div className="stat"><div className="num">{todayQty}</div><div className="lbl">Qty supplied today</div></div>
        <div className="stat"><div className="num">₹ {monthTotal.toLocaleString('en-IN')}</div><div className="lbl">Month bill total</div></div>
      </div>

      <div className="card">
        <h3>Today's Supply — {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</h3>
        {data.todayRows.length === 0 ? (
          <div className="empty">No supply recorded today yet.</div>
        ) : (
          <table className="data">
            <thead><tr><th>Customer</th><th>Items</th><th>Total Qty</th></tr></thead>
            <tbody>
              {data.todayRows.map((r) => (
                <tr key={r.customerId}>
                  <td>{r.name}</td>
                  <td>
                    {r.items.map((i) => (
                      <span key={i.itemId} className="badge" style={{ marginRight: 6 }}>{i.name}: {i.qty}</span>
                    ))}
                  </td>
                  <td>{r.items.reduce((a, i) => a + i.qty, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>{monthLabel(month)} Month Totals</h3>
        {data.monthRows.length === 0 ? (
          <div className="empty">No supply in this month.</div>
        ) : (
          <table className="data">
            <thead><tr><th>Customer</th><th>Qty per item</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {data.monthRows.map((r) => (
                <tr key={r.customerId}>
                  <td>{r.name}</td>
                  <td>
                    {r.items.map((i) => (
                      <span key={i.itemId} className="badge" style={{ marginRight: 6 }}>{i.name}: {i.qty}</span>
                    ))}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>₹ {r.total.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Recent Invoices</h3>
        {data.recentInvoices.length === 0 ? (
          <div className="empty">No invoices generated yet.</div>
        ) : (
          <table className="data">
            <thead><tr><th>Invoice No</th><th>Customer</th><th>Period</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {data.recentInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td>#{inv.invoiceNo}</td>
                  <td>{inv.customerName}</td>
                  <td className="muted">{inv.from} → {inv.to}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>₹ {inv.total.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
