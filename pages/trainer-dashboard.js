import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetTrainerSales, apiGetMyAffiliates, formatPrice } from '../utils/api';

const NavCard = ({ icon, title, desc, href, router }) => (
  <div
    className="card"
    onClick={() => router.push(href)}
    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.5rem' }}
  >
    <div>
      <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>{icon} {title}</div>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{desc}</div>
    </div>
    <span style={{ fontSize: '1.4rem', color: 'var(--gold)', lineHeight: 1 }}>→</span>
  </div>
);

export default function TrainerDashboard() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [sales, setSales] = useState([]);
  const [affiliates, setAffiliates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token && !loading) { router.push('/login'); return; }
    if (token) load();
  }, [token]);

  const load = async () => {
    setLoading(true);
    try {
      const [salesData, affData] = await Promise.all([
        apiGetTrainerSales(token),
        apiGetMyAffiliates(token),
      ]);
      setSales(Array.isArray(salesData.data) ? salesData.data : []);
      setAffiliates(affData.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const totalLeads     = sales.length;
  const pendingCount   = sales.filter(s => s.status === 'pending').length;
  const transacCount   = sales.filter(s => s.status === 'transac').length;
  const paidCount      = sales.filter(s => s.status === 'paid').length;
  const cancelledCount = sales.filter(s => s.status === 'cancelled').length;
  const affiliateCount = affiliates.length;
  const pendingComm    = sales
    .filter(s => s.status === 'pending' || s.status === 'transac')
    .reduce((a, s) => a + parseFloat(s.commission_amount || 0), 0);

  const stats = [
    { lbl: 'Total Leads',        val: totalLeads,              cls: ''         },
    { lbl: 'Pending',            val: pendingCount,            cls: 'pending'  },
    { lbl: 'In Transaction',     val: transacCount,            cls: 'pending'  },
    { lbl: 'Paid',               val: paidCount,               cls: 'paid'     },
    { lbl: 'Cancelled',          val: cancelledCount,          cls: 'cancelled' },
    { lbl: 'My Affiliates',      val: affiliateCount,          cls: ''         },
    { lbl: 'Pending Commission', val: formatPrice(pendingComm), cls: 'pending' },
  ];

  return (
    <div className="page-wrap">
      <div className="page-header">
        <h1>🏋️ Trainer Panel</h1>
      </div>

      {error && <div className="msg-error">{error}</div>}

      {/* Stats */}
      <div className="summary-row" style={{ flexWrap: 'wrap' }}>
        {stats.map(s => (
          <div key={s.lbl} className={`summary-card ${s.cls}`}>
            <div className="lbl">{s.lbl}</div>
            <div className="val">{loading ? '—' : s.val}</div>
          </div>
        ))}
      </div>

      {/* Navigation cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        <NavCard router={router} href="/trainer-leads"
          icon="📋" title="Lead Management"
          desc="View and manage all leads captured by your affiliates" />
        <NavCard router={router} href="/trainer-payments"
          icon="💰" title="Bulk Payments"
          desc="Mark transacted leads as paid and track commission payments" />
        <NavCard router={router} href="/trainer-stats"
          icon="📊" title="Stats & Reports"
          desc="Earnings, commission and affiliate breakdown by tax year or date range" />
        <NavCard router={router} href="/trainer-affiliate-mgmt"
          icon="👥" title="Affiliate Management"
          desc="Control which packages each of your affiliates can sell" />
        <NavCard router={router} href="/trainer-availability"
          icon="🗓️" title="Availability Management"
          desc="Set your weekly schedule and manage special days" />
      </div>
    </div>
  );
}

