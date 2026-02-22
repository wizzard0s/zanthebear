import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import {
  apiGetMyTrainers, apiGetMySales, apiGetTrainerAvailablePackages,
  apiCreateSale, apiEditSale, apiUpdateSaleStatus, formatPrice
} from '../utils/api';

export default function Affiliate() {
  const { user, token } = useAuth();
  const router = useRouter();

  const [trainers, setTrainers]   = useState([]);
  const [mySales, setMySales]     = useState([]);
  const [error, setError]         = useState('');
  const [message, setMessage]     = useState('');

  // Filters
  const [trainerFilter, setTrainerFilter] = useState('all');
  const [statusFilter, setStatusFilter]   = useState('all');
  const [dateFrom, setDateFrom]           = useState('');
  const [dateTo, setDateTo]               = useState('');

  // New lead modal
  const [isModalOpen, setIsModalOpen]         = useState(false);
  const [modalLoading, setModalLoading]       = useState(false);
  const [modalError, setModalError]           = useState('');
  const [modalTrainerId, setModalTrainerId]   = useState(null);
  const [modalPackages, setModalPackages]     = useState([]);
  const [pkgLoading, setPkgLoading]           = useState(false);
  const [saleForm, setSaleForm] = useState({ packageId: '', customerName: '', customerEmail: '', customerPhone: '', salePrice: '' });
  // Edit lead modal
  const [editSale, setEditSale]         = useState(null); // the sale being edited
  const [editForm, setEditForm]         = useState({ customerName: '', customerPhone: '', customerEmail: '' });
  const [editLoading, setEditLoading]   = useState(false);
  const [editError, setEditError]       = useState('');

  useEffect(() => {
    if (!token) return;
    apiGetMyTrainers(token).then(d => setTrainers(d.data || [])).catch(() => {});
    loadSales();
  }, [token]);

  const loadSales = async () => {
    try {
      const d = await apiGetMySales(token);
      setMySales(d.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const openModal = () => {
    setModalTrainerId(null); setModalPackages([]); setModalError('');
    setSaleForm({ packageId: '', customerName: '', customerEmail: '', customerPhone: '', salePrice: '' });
    setIsModalOpen(true);
  };
  const closeModal = () => { setIsModalOpen(false); setModalTrainerId(null); setModalPackages([]); };

  const handleSelectTrainer = async (id) => {
    setModalTrainerId(id);
    setSaleForm(f => ({ ...f, packageId: '' }));
    setModalPackages([]); setPkgLoading(true); setModalError('');
    try {
      const d = await apiGetTrainerAvailablePackages(token, id);
      setModalPackages(d.data || []);
    } catch (err) { setModalError(err.message); }
    finally { setPkgLoading(false); }
  };

  const openEdit = (sale) => {
    setEditSale(sale);
    setEditForm({ customerName: sale.customer_name, customerPhone: sale.customer_phone || '', customerEmail: sale.customer_email || '' });
    setEditError('');
  };
  const closeEdit = () => { setEditSale(null); };

  const handleCancel = async (saleId) => {
    if (!confirm('Cancel this lead? This cannot be undone.')) return;
    try {
      await apiUpdateSaleStatus(token, saleId, 'cancelled');
      loadSales();
    } catch (err) { alert(err.message); }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault(); setEditError('');
    if (!editForm.customerName || !editForm.customerPhone) { setEditError('Name and phone are required'); return; }
    setEditLoading(true);
    try {
      await apiEditSale(token, editSale.id, { customerName: editForm.customerName, customerPhone: editForm.customerPhone, customerEmail: editForm.customerEmail });
      closeEdit(); loadSales();
    } catch (err) { setEditError(err.message); }
    finally { setEditLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setModalError('');
    if (!modalTrainerId || !saleForm.packageId || !saleForm.customerName || !saleForm.customerPhone || !saleForm.salePrice) {
      setModalError('Please complete all required fields'); return;
    }
    setModalLoading(true);
    try {
      const d = await apiCreateSale(token, {
        packageId: parseInt(saleForm.packageId), trainerId: modalTrainerId,
        customerName: saleForm.customerName, customerEmail: saleForm.customerEmail,
        customerPhone: saleForm.customerPhone, salePrice: parseFloat(saleForm.salePrice),
      });
      setMessage(`Lead captured! Commission: ${formatPrice(d.data.commissionAmount)}`);
      closeModal(); loadSales();
      setTimeout(() => setMessage(''), 5000);
    } catch (err) { setModalError(err.message); }
    finally { setModalLoading(false); }
  };

  if (!user) return null;

  const truncate = (text, n) => !text ? '' : text.length <= n ? text : text.slice(0, n - 3) + '...';

  // Computed
  const pendingCommission    = mySales.filter(s => s.status === 'pending' || s.status === 'transac').reduce((a,s) => a + parseFloat(s.commission_amount||0), 0);
  const paidCommission       = mySales.filter(s => s.status === 'paid').reduce((a,s) => a + parseFloat(s.commission_amount||0), 0);
  const cancelledCommission  = mySales.filter(s => s.status === 'cancelled').reduce((a,s) => a + parseFloat(s.commission_amount||0), 0);
  const trainerNames         = [...new Set(mySales.map(s => s.trainer_name).filter(Boolean))].sort();

  const filteredAll = mySales.filter(s => {
    if (trainerFilter !== 'all' && s.trainer_name !== trainerFilter) return false;
    if (statusFilter  !== 'all' && s.status !== statusFilter)        return false;
    if (dateFrom) { const d = new Date(s.created_at||s.sale_date); if (isNaN(d)||d<new Date(dateFrom)) return false; }
    if (dateTo)   { const d = new Date(s.created_at||s.sale_date); const e=new Date(dateTo); e.setHours(23,59,59,999); if(isNaN(d)||d>e) return false; }
    return true;
  });

  const anyFilter  = trainerFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo;
  const selPkg     = modalPackages.find(p => String(p.id) === saleForm.packageId);
  const selTrainer = trainers.find(t => t.id === modalTrainerId)?.username;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <h1>💼 Affiliate Panel</h1>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      <div className="card">
        <div className="section-header">
          <h2>My Leads &amp; Commissions</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => router.push('/affiliate-stats')}
              style={{ padding: '5px 14px', fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: 6, cursor: 'pointer' }}>
              📊 Stats
            </button>
            <button className="btn btn-gold" onClick={openModal} style={{padding:'5px 16px',fontSize:'0.85rem'}}>+ Capture Lead</button>
          </div>
        </div>

        {mySales.length === 0 ? (
          <div style={{textAlign:'center',padding:'2.5rem 1rem'}}>
            <div style={{fontSize:'2.5rem',marginBottom:12}}>📋</div>
            <p style={{color:'var(--text-muted)'}}>No leads captured yet — click <strong>+ Capture Lead</strong> to get started</p>
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="summary-row">
              <div className="summary-card cancelled">
                <div className="lbl">Cancelled Commission</div>
                <div className="val">{formatPrice(cancelledCommission)}</div>
              </div>
              <div className="summary-card pending">
                <div className="lbl">Pending Commission</div>
                <div className="val">{formatPrice(pendingCommission)}</div>
              </div>
              <div className="summary-card paid">
                <div className="lbl">Paid Commission</div>
                <div className="val">{formatPrice(paidCommission)}</div>
              </div>
            </div>

            {/* Filters */}
            <div className="filter-bar">
              {trainerNames.length > 0 && (
                <div className="filter-group">
                  <span className="filter-label">Trainer</span>
                  <select className="filter-select" value={trainerFilter} onChange={e => setTrainerFilter(e.target.value)}>
                    <option value="all">All</option>
                    {trainerNames.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              )}
              <div className="filter-group">
                <span className="filter-label">Status</span>
                <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="transac">Transac</option>
                  <option value="paid">Paid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="filter-group">
                <span className="filter-label">From</span>
                <input type="date" className="filter-date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
              </div>
              <div className="filter-group">
                <span className="filter-label">To</span>
                <input type="date" className="filter-date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
              </div>
              {anyFilter && (
                <button className="filter-clear" onClick={() => { setTrainerFilter('all'); setStatusFilter('all'); setDateFrom(''); setDateTo(''); }}>× Clear</button>
              )}
            </div>

            {/* Sales list */}
            {filteredAll.length === 0 ? (
              <p className="no-data">No sales match the current filters</p>
            ) : (
              <div className="pkg-table">
                {filteredAll.map(sale => (
                  <div key={sale.id} style={{
                    background: '#111',
                    borderRadius: 8,
                    padding: '12px 14px',
                    marginBottom: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}>
                    {/* Line 1: package name + price */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{sale.package_name}</span>
                      <span style={{ fontWeight: 700, color: '#c9a84c', fontSize: 14, flexShrink: 0, marginLeft: 8 }}>{formatPrice(sale.sale_price)}</span>
                    </div>
                    {/* Line 2: customer name · phone · email */}
                    <div style={{ fontSize: 13, color: '#ccc', display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
                      <span>{sale.customer_name}</span>
                      {sale.customer_phone && <span style={{ color: '#aaa' }}>{sale.customer_phone}</span>}
                      {sale.customer_email && <span style={{ color: '#777', fontSize: 12 }}>{sale.customer_email}</span>}
                    </div>
                    {/* Bottom row: actions + status (left) | trainer (right) */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {sale.status === 'pending' && (<>
                          <button
                            onClick={() => openEdit(sale)}
                            title="Edit customer details"
                            style={{ background: 'transparent', border: '1px solid #555', borderRadius: 5, color: '#aaa', padding: '3px 9px', fontSize: 13, cursor: 'pointer', lineHeight: 1 }}
                          >✏️</button>
                          <button
                            onClick={() => handleCancel(sale.id)}
                            style={{ background: 'transparent', border: '1px solid #7a1a1a', borderRadius: 5, color: '#c05', padding: '3px 10px', fontSize: 11, cursor: 'pointer' }}
                          >Cancel</button>
                        </>)}
                        <span className={`pill pill-${sale.status}`}>{sale.status}</span>
                      </div>
                      {sale.trainer_name && (
                        <span style={{ fontSize: 11, color: '#666' }}>{sale.trainer_name}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Capture Lead Modal ── */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Capture a Lead</h2>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>
            <div className="modal-body">
              {modalError && <div className="msg-error">{modalError}</div>}

              {/* Step 1 – Trainer */}
              <div className="modal-step">
                <div className="modal-step-label">Step 1 — Select Trainer</div>
                {trainers.length === 0 ? (
                  <p style={{color:'var(--text-muted)',fontSize:'0.85rem',padding:'8px 0'}}>No trainers assigned to you yet. Contact your manager.</p>
                ) : (
                <select className="filter-select" style={{ width: '100%', minWidth: 'unset' }}
                  value={modalTrainerId ?? ''}
                  onChange={e => { const id = parseInt(e.target.value); if(id) handleSelectTrainer(id); }}>
                  <option value="">-- Choose a trainer --</option>
                  {trainers.map(t => <option key={t.id} value={t.id}>{t.username}</option>)}
                </select>
                )}
              </div>

              {/* Step 2 – Package */}
              {modalTrainerId && (
                <div className="modal-step">
                  <div className="modal-step-label">Step 2 — Select Package ({selTrainer})</div>
                  {pkgLoading ? <p className="no-data">Loading…</p> : modalPackages.length === 0 ? (
                    <p className="no-data">No packages available for this trainer</p>
                  ) : (
                    <div className="pkg-option-list">
                      {modalPackages.map(pkg => (
                        <div key={pkg.id}
                          className={`pkg-option${saleForm.packageId === String(pkg.id) ? ' selected' : ''}`}
                          onClick={() => setSaleForm(f => ({ ...f, packageId: String(pkg.id), salePrice: pkg.price }))}>
                          <div className="pkg-opt-top">
                            <span className="pkg-opt-name">{pkg.name}</span>
                            <span style={{color:'var(--gold)',fontWeight:700,flexShrink:0}}>{formatPrice(pkg.price)}</span>
                          </div>
                          <div className="pkg-opt-bottom">
                            <span style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>{truncate(pkg.description, 45) || ' '}</span>
                            <span className="pkg-opt-comm">Commission: {formatPrice(pkg.commission)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3 – Customer */}
              {modalTrainerId && saleForm.packageId && (
                <form onSubmit={handleSubmit}>
                  <div className="modal-step">
                    <div className="modal-step-label">Step 3 — Customer Details</div>
                    {selPkg && (
                      <div className="pkg-selected-summary">
                        <strong>{selPkg.name}</strong> — {formatPrice(selPkg.price)} — {selPkg.total_hours} hrs
                      </div>
                    )}
                    <div className="form-group">
                      <label>Customer Name *</label>
                      <input type="text" placeholder="Full name" value={saleForm.customerName} onChange={e => setSaleForm(f=>({...f,customerName:e.target.value}))} required />
                    </div>
                    <div className="form-group">
                      <label>Phone *</label>
                      <input type="tel" placeholder="Phone number" value={saleForm.customerPhone} onChange={e => setSaleForm(f=>({...f,customerPhone:e.target.value}))} required />
                    </div>
                    <div className="form-group">
                      <label>Email (optional)</label>
                      <input type="email" placeholder="Email address" value={saleForm.customerEmail} onChange={e => setSaleForm(f=>({...f,customerEmail:e.target.value}))} />
                    </div>
                    <div className="form-group">
                      <label>Package Price (R)</label>
                      <input type="number" step="0.01" value={saleForm.salePrice} readOnly style={{ opacity: 0.7 }} />
                    </div>
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                    <button type="submit" className="btn btn-gold" disabled={modalLoading}>
                      {modalLoading ? 'Saving…' : 'Capture Lead'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Lead Modal ── */}
      {editSale && (
        <div className="modal-overlay" onClick={closeEdit}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Lead</h2>
              <button className="modal-close" onClick={closeEdit}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-muted)' }}>
                <strong style={{ color: '#fff' }}>{editSale.package_name}</strong>
                &nbsp;·&nbsp;{formatPrice(editSale.sale_price)}
                &nbsp;·&nbsp;<span className={`pill pill-${editSale.status}`}>{editSale.status}</span>
              </div>
              {editError && <div className="msg-error">{editError}</div>}
              <form onSubmit={handleEditSubmit}>
                <div className="form-group">
                  <label>Customer Name *</label>
                  <input type="text" value={editForm.customerName} onChange={e => setEditForm(f => ({...f, customerName: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label>Phone *</label>
                  <input type="tel" value={editForm.customerPhone} onChange={e => setEditForm(f => ({...f, customerPhone: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label>Email (optional)</label>
                  <input type="email" value={editForm.customerEmail} onChange={e => setEditForm(f => ({...f, customerEmail: e.target.value}))} />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={closeEdit}>Cancel</button>
                  <button type="submit" className="btn btn-gold" disabled={editLoading}>
                    {editLoading ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
