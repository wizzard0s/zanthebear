import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import {
  apiGetTrainers,
  apiGetAffiliates, apiGetAffiliateAssignments, apiAssignAffiliate, apiToggleAffiliateAssignment,
} from '../utils/api';

export default function TrainerManagement() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [error, setError]     = useState('');
  const [message, setMessage] = useState('');

  // Data
  const [trainers, setTrainers]               = useState([]);
  const [affiliates, setAffiliates]           = useState([]);
  const [affAssignments, setAffAssignments]   = useState([]);

  // Assign form
  const [showAffForm, setShowAffForm]         = useState(false);
  const [affForm, setAffForm]                 = useState({ trainerId: '', affiliateId: '' });

  // Filter
  const [filterAffTrainer, setFilterAffTrainer] = useState('');

  useEffect(() => { if (!token) return; loadAll(); }, [token]);

  const loadAll = () => {
    apiGetTrainers(token).then(d => setTrainers(d.data || [])).catch(e => setError(e.message));
    apiGetAffiliates(token).then(d => setAffiliates(d.data || [])).catch(e => setError(e.message));
    apiGetAffiliateAssignments(token).then(d => setAffAssignments(d.data || [])).catch(e => setError(e.message));
  };

  const flash = (msg) => { setMessage(msg); setTimeout(() => setMessage(''), 3000); };

  // ── Affiliate assignment CRUD ──
  const saveAffAssign = async (e) => {
    e.preventDefault(); setError('');
    try {
      await apiAssignAffiliate(token, { trainerId: parseInt(affForm.trainerId), affiliateId: parseInt(affForm.affiliateId) });
      flash('Affiliate assigned');
      const savedTrainerId = affForm.trainerId;
      setShowAffForm(false); setAffForm({ trainerId: '', affiliateId: '' });
      setFilterAffTrainer(savedTrainerId);
      loadAll();
    } catch (err) { setError(err.message); }
  };

  const toggleAffAssign = async (id, active) => {
    try { await apiToggleAffiliateAssignment(token, id, { isActive: active ? 0 : 1 }); loadAll(); }
    catch (err) { setError(err.message); }
  };

  if (!user) return null;

  // Affiliates not yet assigned to selected trainer (active)
  const assignedAffiliateIds = affAssignments
    .filter(a => String(a.trainer_id) === String(affForm.trainerId) && parseInt(a.is_active) === 1)
    .map(a => parseInt(a.affiliate_id));
  const availableAffiliates = affForm.trainerId
    ? affiliates.filter(a => !assignedAffiliateIds.includes(parseInt(a.id)))
    : affiliates;

  const filteredAffAssignments = filterAffTrainer
    ? affAssignments.filter(a => String(a.trainer_id) === String(filterAffTrainer))
    : affAssignments;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>🏋️ Trainer Management</h1>
        <button onClick={() => router.push('/admin')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>← Back</button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      {/* ── Trainers list ── */}
      <div className="card" style={{marginBottom: 24}}>
        <div className="section-header">
          <h2>Trainers</h2>
          <button onClick={loadAll} title="Reload" style={{background:'none',border:'none',cursor:'pointer',color:'var(--green)',fontSize:'1.2rem',lineHeight:1,padding:'2px 4px'}}>↻</button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Username</th><th>Email</th><th>Cell</th><th>Assigned Affiliates</th></tr></thead>
            <tbody>
              {trainers.map(t => {
                const count = affAssignments.filter(a => String(a.trainer_id) === String(t.id) && parseInt(a.is_active) === 1).length;
                return (
                  <tr key={t.id}>
                    <td>{t.username}</td>
                    <td style={{color:'var(--text-muted)'}}>{t.email || '—'}</td>
                    <td style={{color:'var(--text-muted)'}}>{t.cell || '—'}</td>
                    <td>
                      {count > 0
                        ? <span className="pill pill-paid">{count} affiliate{count !== 1 ? 's' : ''}</span>
                        : <span style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>None</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mobile-cards">
          {trainers.map(t => {
            const count = affAssignments.filter(a => String(a.trainer_id) === String(t.id) && parseInt(a.is_active) === 1).length;
            return (
              <div key={t.id} className="row-card" style={{gap:3,padding:'8px 10px'}}>
                <div className="row-card-top" style={{marginBottom:1}}>
                  <span className="row-card-title">{t.username}</span>
                  {count > 0
                    ? <span className="pill pill-paid" style={{fontSize:'0.7rem',padding:'1px 7px'}}>{count} affiliate{count !== 1 ? 's' : ''}</span>
                    : <span style={{color:'var(--text-muted)',fontSize:'0.75rem'}}>No affiliates</span>}
                </div>
                {(t.email || t.cell) && (
                  <div style={{fontSize:'0.75rem',color:'var(--text-muted)'}}>{t.email}{t.email && t.cell ? ' · ' : ''}{t.cell}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Affiliate Assignments ── */}
      <div className="card">
        <div className="section-header">
          <h2>Affiliate Assignments</h2>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <button onClick={loadAll} title="Reload" style={{background:'none',border:'none',cursor:'pointer',color:'var(--green)',fontSize:'1.2rem',lineHeight:1,padding:'2px 4px',flexShrink:0}}>↻</button>
            <button className="btn btn-gold" onClick={() => setShowAffForm(true)}>+ Assign</button>
          </div>
        </div>
        <div className="filter-row">
          <label>Filter by Trainer</label>
          <select value={filterAffTrainer} onChange={e => setFilterAffTrainer(e.target.value)}>
            <option value="">All Trainers</option>
            {trainers.map(t => <option key={t.id} value={t.id}>{t.username}</option>)}
          </select>
          {filterAffTrainer && (
            <button className="btn btn-ghost" style={{padding:'5px 10px',fontSize:'0.8rem'}} onClick={() => setFilterAffTrainer('')}>✕ Clear</button>
          )}
        </div>

        {filteredAffAssignments.length === 0 ? (
          <p style={{color:'var(--text-muted)',padding:'16px 0'}}>
            {filterAffTrainer ? 'No affiliates assigned to this trainer.' : 'No affiliate assignments yet. Click &quot;+ Assign&quot; to add one.'}
          </p>
        ) : (
          <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Trainer</th><th>Affiliate</th><th>Cell</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filteredAffAssignments.map(a => (
                  <tr key={a.id}>
                    <td>{a.trainer_username}</td>
                    <td>{a.affiliate_username}</td>
                    <td style={{color:'var(--text-muted)'}}>{a.affiliate_cell || '—'}</td>
                    <td><span className={`pill ${parseInt(a.is_active) ? 'pill-paid' : 'pill-danger'}`}>{parseInt(a.is_active) ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div style={{display:'flex',alignItems:'center',gap:6}}>
                        <span className={`toggle-switch${parseInt(a.is_active) ? ' on' : ''}`} onClick={() => toggleAffAssign(a.id, a.is_active)} style={{cursor:'pointer'}} />
                        <span style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.04em'}}>{parseInt(a.is_active) ? 'Deactivate' : 'Activate'}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {filteredAffAssignments.map(a => (
              <div key={a.id} className="row-card" style={{gap:3,padding:'8px 10px'}}>
                <div className="row-card-top" style={{marginBottom:1}}>
                  <span className="row-card-title">{a.trainer_username}</span>
                  <span className={`pill ${parseInt(a.is_active) ? 'pill-paid' : 'pill-danger'}`} style={{fontSize:'0.7rem',padding:'1px 7px'}}>{parseInt(a.is_active) ? 'Active' : 'Inactive'}</span>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,lineHeight:1.4}}>
                  <span style={{fontSize:'0.82rem',color:'var(--text-primary)',fontWeight:600}}>{a.affiliate_username}</span>
                  <span style={{fontSize:'0.79rem',color:'var(--text-muted)',flexShrink:0}}>{a.affiliate_cell || '—'}</span>
                </div>
                <div className="row-card-footer" style={{marginTop:4}}>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <span className={`toggle-switch${parseInt(a.is_active) ? ' on' : ''}`} onClick={() => toggleAffAssign(a.id, a.is_active)} style={{cursor:'pointer'}} />
                    <span style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.04em'}}>{parseInt(a.is_active) ? 'Deactivate' : 'Activate'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </div>

      {/* ── Assign modal ── */}
      {showAffForm && (
        <div className="modal-overlay" onClick={() => setShowAffForm(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Assign Affiliate to Trainer</h2>
              <button className="modal-close" onClick={() => setShowAffForm(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={saveAffAssign}>
                <div className="form-group"><label>Trainer *</label>
                  <select value={affForm.trainerId} onChange={e => setAffForm(f => ({...f, trainerId: e.target.value, affiliateId: ''}))} required>
                    <option value="">-- Select trainer --</option>
                    {trainers.map(t => <option key={t.id} value={t.id}>{t.username}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Affiliate *</label>
                  <select value={affForm.affiliateId} onChange={e => setAffForm(f => ({...f, affiliateId: e.target.value}))} required disabled={!affForm.trainerId}>
                    <option value="">{affForm.trainerId ? (availableAffiliates.length ? '-- Select affiliate --' : 'All affiliates already assigned') : '-- Select a trainer first --'}</option>
                    {availableAffiliates.map(a => <option key={a.id} value={a.id}>{a.username}</option>)}
                  </select>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowAffForm(false)}>Cancel</button>
                  <button type="submit" className="btn btn-gold">Assign</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
