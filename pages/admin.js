import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useAuth } from '../context/AuthContext';
import { apiGetUsers, apiGetPackages } from '../utils/api';

export default function AdminDashboard() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({ users:[], packages:[] });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiGetUsers(token),
      apiGetPackages(token),
    ]).then(([u, p]) => setStats({ users: u.data||[], packages: p.data||[] }))
      .catch(() => setError('Failed to load stats'));
  }, [token]);

  if (!user) return null;

  const trainers   = stats.users.filter(u=>u.type==='trainer');
  const affiliates  = stats.users.filter(u=>u.type==='affiliate');

  return (
    <div className="page-wrap">
      <div className="page-header"><h1>Admin Dashboard</h1></div>
      {error && <div className="msg-error">{error}</div>}

      {/* ── Summary cards ── */}
      <div className="summary-row" style={{gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))'}}>
        <div className="summary-card">
          <div className="summary-card-label">Total Users</div>
          <div className="summary-card-value">{stats.users.length}</div>
        </div>
        <div className="summary-card">
          <div className="summary-card-label">Trainers</div>
          <div className="summary-card-value" style={{color:'var(--gold)'}}>{trainers.length}</div>
        </div>
        <div className="summary-card">
          <div className="summary-card-label">Affiliates</div>
          <div className="summary-card-value" style={{color:'var(--gold)'}}>{affiliates.length}</div>
        </div>
        <div className="summary-card">
          <div className="summary-card-label">Packages</div>
          <div className="summary-card-value">{stats.packages.length}</div>
        </div>
      </div>

      {/* ── Quick navigation tiles ── */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:'1rem',marginTop:'1.5rem'}}>
        {[
          { href:'/users',             icon:'👥', label:'Users',              desc:'Create and manage user accounts' },
          { href:'/package-manager',  icon:'📦', label:'Packages',           desc:'CRUD packages + trainer assignments' },
          { href:'/trainer-management',icon:'🏋️', label:'Trainer Management', desc:'Trainers and their affiliate assignments' },
          { href:'/commissions',      icon:'💰', label:'Commissions',        desc:'Review and pay affiliate commissions' },
          { href:'/affiliate',        icon:'🤝', label:'Affiliate View',     desc:'See the affiliate panel' },
          { href:'/trainer-dashboard',icon:'🎽', label:'Trainer View',       desc:'See the trainer dashboard' },
        ].map(tile => (
          <Link key={tile.href} href={tile.href} style={{textDecoration:'none'}}>
            <div className="card" style={{cursor:'pointer',transition:'border-color .2s'}} onMouseEnter={e=>e.currentTarget.style.borderColor='var(--gold)'} onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
              <div style={{fontSize:'2rem',marginBottom:8}}>{tile.icon}</div>
              <div style={{color:'var(--gold)',fontWeight:600,marginBottom:4}}>{tile.label}</div>
              <div style={{color:'var(--text-muted)',fontSize:'0.85rem'}}>{tile.desc}</div>
            </div>
          </Link>
        ))}
      </div>

    </div>
  );
}
