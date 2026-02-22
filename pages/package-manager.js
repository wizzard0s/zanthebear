import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetPackages, apiCreatePackage, apiUpdatePackage,
         apiGetTrainers, apiAssignPackage, apiGetTrainerAssignments, apiUpdateAssignment,
         formatPrice } from '../utils/api';

export default function PackageManager() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState('packages');
  const [packages, setPackages]       = useState([]);
  const [trainers, setTrainers]       = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [error, setError]             = useState('');
  const [message, setMessage]         = useState('');

  // Package form
  const [showPkgForm, setShowPkgForm] = useState(false);
  const [editPkg, setEditPkg]         = useState(null);
  const [pkgForm, setPkgForm] = useState({ name:'', description:'', totalHours:'', price:'', defaultAffiliateCommission:'', isActive: 1 });

  // Assign form
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [assignForm, setAssignForm] = useState({ trainerId:'', packageId:'', commissionOverride:'' });

  // Filters
  const [filterTrainer, setFilterTrainer] = useState('');
  const [showInactivePkg, setShowInactivePkg] = useState(false);

  const truncate = (text, n) => !text ? '' : text.length <= n ? text : text.slice(0, n - 3) + '...';

  useEffect(() => { if (!token) return; loadAll(); }, [token]);

  const loadAll = () => {
    apiGetPackages(token).then(d=>setPackages(d.data||[])).catch(e=>setError(e.message));
    apiGetTrainers(token).then(d=>setTrainers(d.data||[])).catch(e=>setError(e.message));
    apiGetTrainerAssignments(token).then(d=>setAssignments(d.data||[])).catch(e=>setError(e.message));
  };

  const flash = (msg) => { setMessage(msg); setTimeout(()=>setMessage(''),3000); };

  // ── Packages CRUD ──
  const openCreate = () => { setEditPkg(null); setPkgForm({name:'',description:'',totalHours:'',price:'',defaultAffiliateCommission:'',isActive:1}); setShowPkgForm(true); };
  const openEdit   = (p)  => { setEditPkg(p); setPkgForm({name:p.name,description:p.description||'',totalHours:p.total_hours,price:p.price,defaultAffiliateCommission:p.default_affiliate_commission,isActive:p.is_active??1}); setShowPkgForm(true); };
  const closePkg   = ()   => { setShowPkgForm(false); setEditPkg(null); };

  const savePkg = async (e) => {
    e.preventDefault(); setError('');
    try {
      const body = { name:pkgForm.name, description:pkgForm.description, totalHours:parseFloat(pkgForm.totalHours), price:parseFloat(pkgForm.price), defaultAffiliateCommission:parseFloat(pkgForm.defaultAffiliateCommission), isActive: pkgForm.isActive };
      if (editPkg) await apiUpdatePackage(token, editPkg.id, body);
      else         await apiCreatePackage(token, body);
      flash(editPkg ? 'Package updated' : 'Package created');
      closePkg(); loadAll();
    } catch (err) { setError(err.message); }
  };



  // ── Assignments ──
  const saveAssign = async (e) => {
    e.preventDefault(); setError('');
    try {
      await apiAssignPackage(token, { trainerId: parseInt(assignForm.trainerId), packageId: parseInt(assignForm.packageId), commissionOverride: assignForm.commissionOverride !== '' ? parseFloat(assignForm.commissionOverride) : null });
      flash('Package assigned');
      const savedTrainerId = assignForm.trainerId;
      setShowAssignForm(false); setAssignForm({trainerId:'',packageId:'',commissionOverride:''});
      setTab('assign');
      // Set filter to the trainer we just assigned so they can see the new row immediately
      setFilterTrainer(savedTrainerId);
      loadAll();
    } catch (err) { setError(err.message); }
  };

  const toggleAssign = async (id, active) => {
    try { await apiUpdateAssignment(token, id, { isActive: !active }); loadAll(); }
    catch (err) { setError(err.message); }
  };

  if (!user) return null;

  // Packages not yet actively assigned to the currently-selected trainer
  const assignedPackageIds = assignments
    .filter(a => String(a.trainer_id) === String(assignForm.trainerId) && parseInt(a.is_active) === 1)
    .map(a => parseInt(a.package_id));
  const availablePackages = assignForm.trainerId
    ? packages.filter(p => !assignedPackageIds.includes(parseInt(p.id)))
    : packages;

  // Filter packages
  const filteredPackages = showInactivePkg ? packages : packages.filter(p => parseInt(p.is_active) === 1);

  // Filter assignments by selected trainer
  const filteredAssignments = filterTrainer
    ? assignments.filter(a => String(a.trainer_id) === String(filterTrainer))
    : assignments;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>📦 Package Manager</h1>
        <button onClick={() => router.push('/admin')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>← Back</button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      <div className="tabs">
        <button className={`tab-btn${tab==='packages'?' active':''}`} onClick={()=>setTab('packages')}>Packages</button>
        <button className={`tab-btn${tab==='assign'?' active':''}`}   onClick={()=>setTab('assign')}>Trainer Assignments</button>
      </div>

      {/* ── Packages Tab ── */}
      {tab === 'packages' && (
        <div className="card">
          <div className="section-header">
            <h2>All Packages</h2>
            <div style={{display:'flex',gap:8,alignItems:'center'}}>
              <button onClick={loadAll} title="Reload" style={{background:'none',border:'none',cursor:'pointer',color:'var(--green)',fontSize:'1.2rem',lineHeight:1,padding:'2px 4px',flexShrink:0}}>↻</button>
              <button className="btn btn-gold" onClick={openCreate}>+ New Package</button>
            </div>
          </div>
          <div className="filter-row">
            <div style={{flex:1}} />
            <label style={{display:'flex',alignItems:'center',gap:7,cursor:'pointer',userSelect:'none',flexShrink:0}}>
              <span style={{fontSize:'0.78rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.05em'}}>Inactive</span>
              <span className={`toggle-switch${showInactivePkg ? ' on' : ''}`} onClick={() => setShowInactivePkg(v => !v)} />
            </label>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Hours</th><th>Price</th><th>Commission</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filteredPackages.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div>{p.name}</div>
                      {p.description && <div style={{fontSize:'0.75rem',color:'var(--text-muted)',marginTop:1}}>{truncate(p.description, 40)}</div>}
                    </td>
                    <td style={{color:'var(--text-muted)'}}>{p.total_hours}h</td>
                    <td style={{color:'var(--gold)'}}>{formatPrice(p.price)}</td>
                    <td style={{color:'var(--green)'}}>{formatPrice(p.default_affiliate_commission)}</td>
                    <td><span className={`pill ${parseInt(p.is_active) ? 'pill-paid' : 'pill-danger'}`}>{parseInt(p.is_active) ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <button style={{background:'none',border:'none',cursor:'pointer',padding:'4px 6px',fontSize:'1rem',lineHeight:1}} onClick={() => openEdit(p)} title="Edit">✏️</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {filteredPackages.map(p => (
              <div key={p.id} className="row-card" style={{gap:3,padding:'8px 10px'}}>
                <div className="row-card-top" style={{marginBottom:1}}>
                  <span className="row-card-title">{p.name}</span>
                  <span className={`pill ${parseInt(p.is_active) ? 'pill-paid' : 'pill-danger'}`} style={{fontSize:'0.7rem',padding:'1px 7px'}}>{parseInt(p.is_active) ? 'Active' : 'Inactive'}</span>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,lineHeight:1.3}}>
                  <span style={{fontSize:'0.75rem',color:'var(--text-muted)',flex:1,minWidth:0}}>{truncate(p.description, 40)}</span>
                  <span style={{fontSize:'0.82rem',color:'var(--green)',fontWeight:700,flexShrink:0,whiteSpace:'nowrap'}}>{formatPrice(p.price)}</span>
                </div>
                <div className="row-card-footer" style={{marginTop:4}}>
                  <button style={{background:'none',border:'none',cursor:'pointer',padding:'2px 4px',fontSize:'1rem',lineHeight:1}} onClick={() => openEdit(p)} title="Edit">✏️</button>
                  <span style={{fontSize:'0.75rem',color:'#e05555',fontWeight:600}}>{formatPrice(p.default_affiliate_commission)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Assignments Tab ── */}
      {tab === 'assign' && (
        <div className="card">
          <div className="section-header">
            <h2>Package Assignments</h2>
            <div style={{display:'flex',gap:8,alignItems:'center'}}>
              <button onClick={loadAll} title="Reload" style={{background:'none',border:'none',cursor:'pointer',color:'var(--green)',fontSize:'1.2rem',lineHeight:1,padding:'2px 4px',flexShrink:0}}>↻</button>
              <button className="btn btn-gold" onClick={()=>setShowAssignForm(true)}>+ Assign</button>
            </div>
          </div>
          <div className="filter-row">
            <label>Filter by Trainer</label>
            <select value={filterTrainer} onChange={e=>setFilterTrainer(e.target.value)}>
              <option value="">All Trainers</option>
              {trainers.map(t=><option key={t.id} value={t.id}>{t.username}</option>)}
            </select>
            {filterTrainer && (
              <button className="btn btn-ghost" style={{padding:'5px 10px',fontSize:'0.8rem'}} onClick={()=>setFilterTrainer('')}>✕ Clear</button>
            )}
          </div>
          {filteredAssignments.length === 0 ? (
            <p style={{color:'var(--text-muted)',padding:'16px 0'}}>
              {filterTrainer ? 'No assignments for this trainer.' : 'No assignments found. Click &quot;+ Assign&quot; to add one.'}
            </p>
          ) : (
          <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Trainer</th><th>Package</th><th>Commission Override</th><th>Active</th><th></th></tr></thead>
              <tbody>
                {filteredAssignments.map(a => (
                  <tr key={a.id}>
                    <td>{a.trainer_username}</td>
                    <td>
                      <div>{a.package_name}</div>
                      <div style={{fontSize:'0.75rem',color:'var(--green)',fontWeight:600}}>{formatPrice(a.price)}</div>
                    </td>
                    <td style={{color:'#e05555',fontWeight:600}}>{formatPrice(a.effective_commission)}</td>
                    <td><span className={`pill ${a.is_active ? 'pill-paid' : 'pill-danger'}`}>{a.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div style={{display:'flex',alignItems:'center',gap:6}}>
                        <span className={`toggle-switch${a.is_active ? ' on' : ''}`} onClick={()=>toggleAssign(a.id,a.is_active)} style={{cursor:'pointer'}} />
                        <span style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.04em'}}>{a.is_active ? 'Deactivate' : 'Activate'}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {filteredAssignments.map(a => (
              <div key={a.id} className="row-card" style={{gap:3,padding:'8px 10px'}}>
                <div className="row-card-top" style={{marginBottom:1}}>
                  <span className="row-card-title">{a.trainer_username}</span>
                  <span className={`pill ${a.is_active ? 'pill-paid' : 'pill-danger'}`} style={{fontSize:'0.7rem',padding:'1px 7px'}}>{a.is_active ? 'Active' : 'Inactive'}</span>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,lineHeight:1.4}}>
                  <span style={{fontSize:'0.82rem',color:'var(--text-primary)',fontWeight:600}}>{a.package_name}</span>
                  <span style={{fontSize:'0.79rem',color:'var(--green)',fontWeight:700,flexShrink:0}}>{formatPrice(a.price)}</span>
                </div>
                <div className="row-card-footer" style={{marginTop:4}}>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <span className={`toggle-switch${a.is_active ? ' on' : ''}`} onClick={()=>toggleAssign(a.id,a.is_active)} style={{cursor:'pointer'}} />
                    <span style={{fontSize:'0.72rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.04em'}}>{a.is_active ? 'Deactivate' : 'Activate'}</span>
                  </div>
                  <span style={{fontSize:'0.75rem',color:'#e05555',fontWeight:600}}>{formatPrice(a.effective_commission)}</span>
                </div>
              </div>
            ))}
          </div>
          </>
          )}
        </div>
      )}

      {/* ── Package form modal ── */}
      {showPkgForm && (
        <div className="modal-overlay" onClick={closePkg}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editPkg ? 'Edit Package' : 'New Package'}</h2>
              <button className="modal-close" onClick={closePkg}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={savePkg}>
                <div className="form-group"><label>Name *</label><input value={pkgForm.name} onChange={e=>setPkgForm(f=>({...f,name:e.target.value}))} required /></div>
                <div className="form-group"><label>Description</label><input value={pkgForm.description} onChange={e=>setPkgForm(f=>({...f,description:e.target.value}))} /></div>
                <div className="form-group"><label>Total Hours *</label><input type="number" step="0.5" value={pkgForm.totalHours} onChange={e=>setPkgForm(f=>({...f,totalHours:e.target.value}))} required /></div>
                <div className="form-group"><label>Price (R) *</label><input type="number" step="0.01" value={pkgForm.price} onChange={e=>setPkgForm(f=>({...f,price:e.target.value}))} required /></div>
                <div className="form-group"><label>Default Commission (R) *</label><input type="number" step="0.01" value={pkgForm.defaultAffiliateCommission} onChange={e=>setPkgForm(f=>({...f,defaultAffiliateCommission:e.target.value}))} required /></div>
                {editPkg && (
                  <div className="form-group"><label>Status</label>
                    <select value={pkgForm.isActive} onChange={e=>setPkgForm(f=>({...f,isActive:parseInt(e.target.value)}))}>
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
                  </div>
                )}
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={closePkg}>Cancel</button>
                  <button type="submit" className="btn btn-gold">Save</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── Assign modal ── */}
      {showAssignForm && (
        <div className="modal-overlay" onClick={()=>setShowAssignForm(false)}>
          <div className="modal-box" onClick={e=>e.stopPropagation()}>
            <div className="modal-header">
              <h2>Assign Package to Trainer</h2>
              <button className="modal-close" onClick={()=>setShowAssignForm(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={saveAssign}>
                <div className="form-group"><label>Trainer *</label>
                  <select value={assignForm.trainerId} onChange={e=>setAssignForm(f=>({...f,trainerId:e.target.value,packageId:''}))} required>
                    <option value="">-- Select trainer --</option>
                    {trainers.map(t=><option key={t.id} value={t.id}>{t.username}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Package *</label>
                  <select value={assignForm.packageId} onChange={e=>setAssignForm(f=>({...f,packageId:e.target.value}))} required disabled={!assignForm.trainerId}>
                    <option value="">{assignForm.trainerId ? (availablePackages.length ? '-- Select package --' : 'All packages already assigned') : '-- Select a trainer first --'}</option>
                    {availablePackages.map(p=><option key={p.id} value={p.id}>{p.name} — {formatPrice(p.price)}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Commission Override (R — leave blank for default)</label>
                  <input type="number" step="0.01" value={assignForm.commissionOverride} onChange={e=>setAssignForm(f=>({...f,commissionOverride:e.target.value}))} placeholder="Optional" />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={()=>setShowAssignForm(false)}>Cancel</button>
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
