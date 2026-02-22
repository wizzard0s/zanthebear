import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetPaymentPanel, apiBulkPay, formatPrice } from '../utils/api';

export default function TrainerPayments() {
  const { user, token } = useAuth();
  const router = useRouter();

  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [message, setMessage]     = useState('');
  const [outstanding, setOutstanding] = useState(0);
  const [paidMonth, setPaidMonth] = useState(0);
  const [leads, setLeads]         = useState([]);
  const [selected, setSelected]   = useState({});
  const [affiliateFilter, setAffiliateFilter] = useState('all');
  const [paying, setPaying]       = useState(false);

  useEffect(() => {
    if (!token && !loading) { router.push('/login'); return; }
    if (token) load();
  }, [token]);

  const load = async () => {
    setLoading(true);
    setSelected({});
    try {
      const res = await apiGetPaymentPanel(token);
      setOutstanding(res.data.outstanding || 0);
      setPaidMonth(res.data.paid_month || 0);
      setLeads(res.data.leads || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const affiliates = useMemo(() =>
    [...new Set(leads.map(l => l.affiliate_name).filter(Boolean))].sort(), [leads]);

  const filtered = useMemo(() =>
    affiliateFilter === 'all' ? leads : leads.filter(l => l.affiliate_name === affiliateFilter),
    [leads, affiliateFilter]);

  const allChecked = filtered.length > 0 && filtered.every(l => selected[l.id]);

  const toggleAll = () => {
    if (allChecked) {
      const next = { ...selected };
      filtered.forEach(l => delete next[l.id]);
      setSelected(next);
    } else {
      const next = { ...selected };
      filtered.forEach(l => { next[l.id] = true; });
      setSelected(next);
    }
  };

  const toggleOne = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }));

  const selectedIds = Object.entries(selected).filter(([, v]) => v).map(([k]) => parseInt(k));
  const selectedComm = leads
    .filter(l => selected[l.id])
    .reduce((a, l) => a + parseFloat(l.commission_amount || 0), 0);

  const handleBulkPay = async () => {
    if (!selectedIds.length) return;
    setPaying(true);
    try {
      await apiBulkPay(token, selectedIds);
      setMessage(`${selectedIds.length} lead(s) marked as paid`);
      setTimeout(() => setMessage(''), 4000);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  };

  const fmt = (d) => d ? new Date(d).toLocaleDateString('en-ZA') : '—';

  if (!user) return null;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>💰 Bulk Payments</h1>
        <button onClick={() => router.push('/trainer-dashboard')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>
          ← Back
        </button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      {/* Stats */}
      <div className="summary-row">
        <div className="summary-card pending">
          <div className="lbl">Outstanding Commission</div>
          <div className="val">{loading ? '—' : formatPrice(outstanding)}</div>
        </div>
        <div className="summary-card paid">
          <div className="lbl">Paid This Month</div>
          <div className="val">{loading ? '—' : formatPrice(paidMonth)}</div>
        </div>
        {selectedIds.length > 0 && (
          <div className="summary-card">
            <div className="lbl">Selected Commission</div>
            <div className="val">{formatPrice(selectedComm)}</div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="section-header">
          <h2>Transacted Leads</h2>
          <button onClick={load} title="Refresh" style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: '#22c55e', cursor: 'pointer', padding: '4px' }}>↺</button>
        </div>

        {/* Filters + actions */}
        <div className="filter-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filter-group">
              <span className="filter-label">Affiliate</span>
              <select className="filter-select" value={affiliateFilter} onChange={e => { setAffiliateFilter(e.target.value); setSelected({}); }}>
                <option value="all">All</option>
                {affiliates.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <input type="checkbox" checked={allChecked} onChange={toggleAll} style={{ accentColor: '#c9a84c', width: 16, height: 16 }} />
              Select all
            </label>
          </div>
          {selectedIds.length > 0 && (
            <button
              onClick={handleBulkPay}
              disabled={paying}
              style={{ fontSize: '0.82rem', padding: '6px 18px', background: '#22c55e', color: '#000', border: 'none', borderRadius: '6px', fontWeight: 700, cursor: paying ? 'not-allowed' : 'pointer', opacity: paying ? 0.6 : 1 }}
            >
              {paying ? 'Processing…' : `✓ Mark ${selectedIds.length} as Paid`}
            </button>
          )}
        </div>

        {loading ? (
          <p className="no-data">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="no-data">No transacted leads{affiliateFilter !== 'all' ? ' for this affiliate' : ''}</p>
        ) : (
          <div className="pkg-table">
            {filtered.map(lead => (
              <div key={lead.id} className="pkg-row" onClick={() => toggleOne(lead.id)}
                style={{ flexDirection: 'column', alignItems: 'stretch', cursor: 'pointer',
                  background: selected[lead.id] ? 'rgba(201,168,76,0.08)' : undefined,
                  borderLeft: selected[lead.id] ? '3px solid #c9a84c' : '3px solid transparent' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input type="checkbox" checked={!!selected[lead.id]} onChange={() => toggleOne(lead.id)}
                      onClick={e => e.stopPropagation()}
                      style={{ accentColor: '#c9a84c', width: 16, height: 16, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{lead.affiliate_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{lead.customer_name}{lead.customer_phone ? ` · ${lead.customer_phone}` : ''}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#22c55e', fontWeight: 600, fontSize: '0.88rem' }}>{formatPrice(lead.sale_price)}</div>
                    <div style={{ color: '#ef4444', fontSize: '0.75rem' }}>{formatPrice(lead.commission_amount)}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', paddingLeft: '26px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{lead.package_name}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Transacted {fmt(lead.transac_date || lead.sale_date)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
