import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetPendingCommissions, apiMarkCommissionPaid, apiGetCommissionHistory, formatPrice } from '../utils/api';

export default function CommissionsPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [tab, setTab]           = useState('pending');
  const [pending, setPending]   = useState([]);
  const [history, setHistory]   = useState([]);
  const [error, setError]       = useState('');
  const [message, setMessage]   = useState('');
  const [paying, setPaying]     = useState(null); // affId being paid

  useEffect(() => { if (!token) return; loadPending(); }, [token]);
  useEffect(() => { if (tab === 'history' && token) loadHistory(); }, [tab, token]);

  const loadPending = () => apiGetPendingCommissions(token).then(d=>setPending(d.data||[])).catch(()=>{});
  const loadHistory = () => apiGetCommissionHistory(token).then(d=>setHistory(d.data||[])).catch(()=>{});

  const flash = (msg) => { setMessage(msg); setTimeout(()=>setMessage(''),3000); };

  // Group pending by affiliate
  const byAffiliate = pending.reduce((acc, row) => {
    const key = row.affiliate_id;
    if (!acc[key]) acc[key] = { id: key, name: row.affiliate_username, rows: [] };
    acc[key].rows.push(row);
    return acc;
  }, {});

  const markAllPaid = async (affId, saleIds) => {
    setPaying(affId); setError('');
    try {
      await Promise.all(saleIds.map(id => apiMarkCommissionPaid(token, id)));
      flash('Commissions marked as paid');
      loadPending();
    } catch (err) { setError(err.message); }
    finally { setPaying(null); }
  };

  if (!user) return null;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>💰 Commissions</h1>
        <button onClick={() => router.push('/admin')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>← Back</button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      <div className="tabs">
        <button className={`tab-btn${tab==='pending'?' active':''}`} onClick={()=>setTab('pending')}>Pending</button>
        <button className={`tab-btn${tab==='history'?' active':''}`} onClick={()=>setTab('history')}>History</button>
      </div>

      {/* ── Pending ── */}
      {tab === 'pending' && (
        Object.keys(byAffiliate).length === 0
          ? <div className="card" style={{color:'var(--text-muted)',textAlign:'center',padding:'2rem'}}>No pending commissions.</div>
          : Object.values(byAffiliate).map(aff => {
              const total = aff.rows.reduce((s,r)=>s+parseFloat(r.commission_amount||0),0);
              const saleIds = aff.rows.map(r=>r.id);
              return (
                <div key={aff.id} className="card" style={{marginBottom:'1rem'}}>
                  <div className="section-header">
                    <div>
                      <span style={{color:'var(--gold)',fontWeight:700}}>{aff.name}</span>
                      <span style={{marginLeft:12,color:'var(--text-muted)',fontSize:'0.85rem'}}>{aff.rows.length} sale{aff.rows.length!==1?'s':''}</span>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:12}}>
                      <span style={{color:'var(--orange)',fontWeight:600}}>{formatPrice(total)}</span>
                      <button
                        className="btn btn-gold"
                        style={{padding:'4px 14px',fontSize:'0.8rem'}}
                        disabled={paying===aff.id}
                        onClick={()=>markAllPaid(aff.id, saleIds)}>
                        {paying===aff.id ? 'Paying...' : 'Mark All Paid'}
                      </button>
                    </div>
                  </div>
                  <div className="pkg-table">
                    {aff.rows.map(r => (
                      <div key={r.id} className="pkg-row">
                        <div className="pkg-line1">
                          <span className="pkg-name">{r.package_name}</span>
                          <span className="pkg-price" style={{color:'var(--gold)'}}>{formatPrice(r.sale_price)}</span>
                        </div>
                        <div className="pkg-line2">
                          <span className="pkg-email">{r.customer_email}</span>
                          <span className="pill pill-pending">{r.status}</span>
                        </div>
                        <div className="pkg-line3">
                          <span style={{color:'var(--text-muted)',fontSize:'0.78rem'}}>{r.trainer_name}</span>
                          <span className="pkg-commission">{formatPrice(r.commission_amount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
      )}

      {/* ── History ── */}
      {tab === 'history' && (
        <div className="card">
          <h2 style={{marginBottom:'1rem'}}>Commission History</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Affiliate</th><th>Package</th><th>Customer</th><th>Commission</th><th>Sale Status</th><th>Date</th></tr></thead>
              <tbody>
                {history.map(h => (
                  <tr key={h.id}>
                    <td style={{color:'var(--gold)'}}>{h.affiliate_username}</td>
                    <td>{h.package_name}</td>
                    <td style={{color:'var(--text-muted)',fontSize:'0.85rem'}}>{h.customer_email}</td>
                    <td style={{color:'var(--green)'}}>{formatPrice(h.commission_amount)}</td>
                    <td><span className={`pill pill-${h.status}`}>{h.status}</span></td>
                    <td style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>{h.sale_date?.slice(0,10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {history.map(h => (
              <div key={h.id} className="row-card">
                <div className="row-card-top">
                  <span className="row-card-title" style={{color:'var(--gold)'}}>{h.affiliate_username}</span>
                  <span style={{color:'var(--green)',fontWeight:700,fontSize:'0.85rem'}}>{formatPrice(h.commission_amount)}</span>
                </div>
                <div className="row-card-line">{h.package_name}</div>
                <div className="row-card-line">{h.customer_email}</div>
                <div className="row-card-footer">
                  <span className={`pill pill-${h.status}`}>{h.status}</span>
                  <span style={{color:'var(--text-muted)',fontSize:'0.75rem'}}>{h.sale_date?.slice(0,10)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
