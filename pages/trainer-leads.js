import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetTrainerSales, apiUpdateSaleStatus, formatPrice } from '../utils/api';

const STATUSES = ['pending', 'transac', 'paid', 'cancelled'];

export default function TrainerLeads() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [statusFilter, setStatusFilter] = useState('pending');
  const [affiliateFilter, setAffiliateFilter] = useState('all');

  useEffect(() => {
    if (!token && !loading) { router.push('/login'); return; }
    if (token) load();
  }, [token]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiGetTrainerSales(token);
      setSales(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStatus = async (saleId, status) => {
    try {
      await apiUpdateSaleStatus(token, saleId, status);
      setMessage('Status updated');
      load();
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const affiliates = [...new Set(sales.map(s => s.affiliate_name).filter(Boolean))].sort();

  const filtered = sales.filter((s) => {
    if (affiliateFilter !== 'all' && s.affiliate_name !== affiliateFilter) return false;
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    return true;
  });

  const totalSales    = sales.length;
  const pendingCount  = sales.filter(s => s.status === 'pending').length;
  const transacCount  = sales.filter(s => s.status === 'transac').length;
  const paidCount     = sales.filter(s => s.status === 'paid').length;
  const cancelCount   = sales.filter(s => s.status === 'cancelled').length;
  const clearFilters = statusFilter !== 'pending' || affiliateFilter !== 'all';

  if (!user) return null;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>📋 My Leads</h1>
        <button onClick={() => router.push('/trainer-dashboard')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>
          ← Back
        </button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      <div className="summary-row">
        <div className="summary-card">
          <div className="lbl">Total Leads</div>
          <div className="val">{totalSales}</div>
        </div>
        <div className="summary-card pending">
          <div className="lbl">Pending</div>
          <div className="val">{pendingCount}</div>
        </div>
        <div className="summary-card">
          <div className="lbl">Transacted</div>
          <div className="val">{transacCount}</div>
        </div>
        <div className="summary-card paid">
          <div className="lbl">Paid</div>
          <div className="val">{paidCount}</div>
        </div>
        <div className="summary-card cancelled">
          <div className="lbl">Cancelled</div>
          <div className="val">{cancelCount}</div>
        </div>
      </div>

      <div className="card">
        <div className="section-header">
          <h2>Lead List</h2>
          <button onClick={load} title="Refresh" style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#22c55e', cursor: 'pointer', padding: '4px' }}>↺</button>
        </div>

        <div className="filter-bar">
          <div className="filter-group">
            <span className="filter-label">Affiliate</span>
            <select className="filter-select" value={affiliateFilter} onChange={e => setAffiliateFilter(e.target.value)}>
              <option value="all">All</option>
              {affiliates.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <span className="filter-label">Status</span>
            <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="all">All</option>
              {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
            </select>
          </div>
          {clearFilters && (
            <button onClick={() => { setStatusFilter('pending'); setAffiliateFilter('all'); }} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: '1.1rem', cursor: 'pointer', padding: '2px 6px', lineHeight: 1 }} title="Reset filters">×</button>
          )}
        </div>

        {loading ? (
          <p className="no-data">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="no-data">No leads found</p>
        ) : (
          <div className="pkg-table">
            {filtered.map(sale => (
              <div key={sale.id} className="pkg-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div className="pkg-row-info">
                  <span className="pkg-line1">
                    <span className="pkg-name">{sale.affiliate_name}</span>
                    <span className={`pill pill-${sale.status}`}>{sale.status}</span>
                  </span>
                  <span className="pkg-line2" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{sale.package_name}</span>
                    <span className="pkg-price">{formatPrice(sale.sale_price)}</span>
                  </span>
                  <span className="pkg-line3">
                    <span>{sale.customer_name}</span>
                    {sale.customer_phone && <><span>·</span><span>{sale.customer_phone}</span></>}
                  </span>
                </div>
                <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                  {sale.status === 'pending' && (<>
                    <button onClick={() => handleStatus(sale.id, 'transac')} style={{ fontSize: '0.75rem', padding: '4px 10px', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '4px', cursor: 'pointer' }}>✓ Transact</button>
                    <button onClick={() => handleStatus(sale.id, 'cancelled')} style={{ fontSize: '0.75rem', padding: '4px 10px', background: 'transparent', border: '1px solid #ef4444', color: '#ef4444', borderRadius: '4px', cursor: 'pointer' }}>✗ Cancel</button>
                  </>)}
                  {sale.status === 'transac' && (
                    <button onClick={() => handleStatus(sale.id, 'pending')} style={{ fontSize: '0.75rem', padding: '4px 10px', background: 'transparent', border: '1px solid #6b7280', color: '#6b7280', borderRadius: '4px', cursor: 'pointer' }}>↩ Pending</button>
                  )}
                  {sale.status === 'cancelled' && (
                    <button onClick={() => handleStatus(sale.id, 'pending')} style={{ fontSize: '0.75rem', padding: '4px 10px', background: 'transparent', border: '1px solid #6b7280', color: '#6b7280', borderRadius: '4px', cursor: 'pointer' }}>↩ Reopen</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
