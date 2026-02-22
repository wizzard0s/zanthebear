import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetUsers, apiCreateUser, apiUpdateUser, apiAdmin2FAGenerate } from '../utils/api';

export default function Users() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({ username: '', email: '', cell: '', password: '', type: 'member', isActive: 1 });

  // 2FA QR modal
  const [qrModal, setQrModal] = useState(null); // { qr_url, username, secret } | null
  const [qrLoading, setQrLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    if (user && user.type !== 'admin' && user.type !== 'manager') { router.push('/'); return; }
    load();
  }, [token]);

  const load = async () => {
    try { const d = await apiGetUsers(token); setUsers(d.data || []); }
    catch (err) { setError(err.message); }
  };

  const openCreate = () => { setEditUser(null); setFormError(''); setForm({ username:'', email:'', cell:'', password:'', type:'member', isActive: 1 }); setShowForm(true); };
  const openEdit   = (u)  => { setEditUser(u); setFormError(''); setForm({ username: u.username, email: u.email||'', cell: u.cell||'', password:'', type: u.type, isActive: u.is_active }); setShowForm(true); };
  const closeForm  = ()   => { setShowForm(false); setEditUser(null); setFormError(''); };

  const open2FA = async (u) => {
    setQrLoading(true);
    try {
      const d = await apiAdmin2FAGenerate(token, u.id);
      setQrModal(d.data);
    } catch (err) { setError(err.message); }
    finally { setQrLoading(false); }
  };

  const handleSave = async (e) => {
    e.preventDefault(); setFormError('');
    try {
      if (editUser) {
        const body = { username: form.username, email: form.email, cell: form.cell, type: form.type, isActive: form.isActive };
        if (form.password) body.password = form.password;
        await apiUpdateUser(token, editUser.id, body);
        setMessage('User updated');
      } else {
        await apiCreateUser(token, form);
        setMessage('User created');
      }
      closeForm(); load();
      setTimeout(() => setMessage(''), 3000);
    } catch (err) { setFormError(err.message); }
  };



  const TYPES = ['admin','manager','trainer','affiliate','member'];
  const [filterType, setFilterType] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const filteredUsers = users
    .filter(u => showInactive ? true : u.is_active)
    .filter(u => filterType ? u.type === filterType : true);

  const pillClass = (type) => type === 'admin' ? 'paid' : type === 'trainer' ? 'transac' : type === 'manager' ? 'paid' : 'pending';
  const statusPill = (active) => active ? 'pill pill-paid' : 'pill pill-danger';

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>👥 Users</h1>
        <button onClick={() => router.push('/admin')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>← Back</button>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      <div className="card">
        <div className="section-header">
          <h2>All Users</h2>
          <button className="btn btn-gold" onClick={openCreate}>+ New User</button>
        </div>
        <div className="filter-row">
          <div style={{display:'flex',alignItems:'center',gap:8,flex:1,minWidth:0}}>
            <label>Type</label>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{flex:'1 1 0',minWidth:0,maxWidth:200}}>
              <option value="">All</option>
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            {filterType && <button onClick={()=>setFilterType('')} title="Clear filter" style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)',fontSize:'1.1rem',lineHeight:1,padding:'0 2px',flexShrink:0}}>{'×'}</button>}
          </div>
          <label style={{display:'flex',alignItems:'center',gap:7,cursor:'pointer',userSelect:'none',flexShrink:0}}>
            <span style={{fontSize:'0.78rem',color:'var(--text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.05em'}}>Inactive</span>
            <span className={`toggle-switch${showInactive ? ' on' : ''}`} onClick={() => setShowInactive(v => !v)} />
          </label>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Username</th><th>Cell</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {filteredUsers.map(u => (
                <tr key={u.id}>
                  <td>{u.username}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{u.cell || '—'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{u.email || '—'}</td>
                  <td><span className={`pill pill-${pillClass(u.type)}`}>{u.type}</span></td>
                  <td><span className={statusPill(u.is_active)}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    {u.username !== 'admin' && (
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button style={{ background:'none', border:'none', cursor:'pointer', padding:'4px 6px', fontSize:'1rem', lineHeight:1 }} onClick={() => openEdit(u)} title="Edit">✏️</button>
                        {['admin','manager','trainer'].includes(u.type) && (
                          <button
                            style={{ background:'none', border:'none', cursor:'pointer', padding:'4px 6px', fontSize:'1rem', lineHeight:1, opacity: u.totp_enabled ? 1 : 0.45 }}
                            onClick={() => open2FA(u)}
                            title={u.totp_enabled ? '2FA active — click to reset QR' : 'Set up 2FA'}
                          >{u.totp_enabled ? '🔐' : '🔑'}</button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-cards">
          {filteredUsers.map(u => (
            <div key={u.id} className="row-card" style={{gap:3,padding:'8px 10px'}}>
              <div className="row-card-top" style={{marginBottom:1}}>
                <span className="row-card-title">{u.username}</span>
                <span className={`pill pill-${pillClass(u.type)}`} style={{fontSize:'0.7rem',padding:'1px 7px'}}>{u.type}</span>
              </div>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:'0.79rem',color:'var(--text-muted)',lineHeight:1.3}}>
                <span>{u.cell || '—'}</span>
                <span>{u.email || '—'}</span>
              </div>
              <div className="row-card-footer" style={{marginTop:4}}>
                {u.username !== 'admin' ? (
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button style={{ background:'none', border:'none', cursor:'pointer', padding:'2px 4px', fontSize:'1rem', lineHeight:1 }} onClick={() => openEdit(u)} title="Edit">✏️</button>
                    {['admin','manager','trainer'].includes(u.type) && (
                      <button
                        style={{ background:'none', border:'none', cursor:'pointer', padding:'2px 4px', fontSize:'1rem', lineHeight:1, opacity: u.totp_enabled ? 1 : 0.45 }}
                        onClick={() => open2FA(u)}
                        title={u.totp_enabled ? '2FA active — click to reset QR' : 'Set up 2FA'}
                      >{u.totp_enabled ? '🔐' : '🔑'}</button>
                    )}
                  </div>
                ) : <span />}
                <span className={statusPill(u.is_active)} style={{fontSize:'0.7rem',padding:'1px 7px'}}>{u.is_active ? 'Active' : 'Inactive'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editUser ? 'Edit User' : 'New User'}</h2>
              <button className="modal-close" onClick={closeForm}>×</button>
            </div>
            <div className="modal-body">
              {formError && <div className="msg-error" style={{marginBottom:12}}>{formError}</div>}
              <form onSubmit={handleSave}>
                <div className="form-group"><label>Username *</label>
                  <input value={form.username} onChange={e=>setForm(f=>({...f,username:e.target.value}))} required /></div>
                <div className="form-group"><label>Cell Number</label>
                  <input
                    type="tel"
                    value={form.cell}
                    onChange={e => setForm(f => ({...f, cell: e.target.value.replace(/\D/g, '').slice(0, 10)}))}
                    placeholder="10 digits, e.g. 0821234567"
                    pattern="\d{10}"
                    title="Cell number must be exactly 10 digits"
                  /></div>
                <div className="form-group"><label>Email</label>
                  <input type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} /></div>
                <div className="form-group"><label>{editUser ? 'New Password (leave blank to keep)' : 'Password *'}</label>
                  <input type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} required={!editUser} /></div>
                <div className="form-group"><label>Role</label>
                  <select value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))}>
                    {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                {editUser && (
                  <div className="form-group"><label>Status</label>
                    <select value={form.isActive} onChange={e=>setForm(f=>({...f,isActive:parseInt(e.target.value)}))}>
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
                  </div>
                )}
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={closeForm}>Cancel</button>
                  <button type="submit" className="btn btn-gold">Save</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── 2FA QR Modal ── */}
      {(qrModal || qrLoading) && (
        <div className="modal-overlay" onClick={() => setQrModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 320 }}>
            <div className="modal-header">
              <h2>🔐 2FA Setup</h2>
              <button className="modal-close" onClick={() => setQrModal(null)}>×</button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              {qrLoading ? (
                <div style={{ padding: '2rem', color: '#666' }}>Generating…</div>
              ) : (
                <>
                  <p style={{ fontSize: '0.82rem', color: '#888', marginBottom: 14, lineHeight: 1.5 }}>
                    Share this QR with <strong style={{ color: '#c9a84c' }}>{qrModal.username}</strong>.<br />
                    They scan it in <strong style={{ color: '#aaa' }}>Google Authenticator</strong> and will be asked to confirm the code on their next login.
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrModal.qr_url} alt="2FA QR" width={200} height={200} style={{ borderRadius: 8, background: '#fff', padding: 6, marginBottom: 12 }} />
                  <p style={{ fontSize: '0.72rem', color: '#555', wordBreak: 'break-all', marginBottom: 0 }}>
                    Manual key: <span style={{ color: '#c9a84c', fontFamily: 'monospace' }}>{qrModal.secret}</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
