import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetTrainerStats } from '../utils/api';

// ── helpers ────────────────────────────────────────────────────────────────────
function taxYear() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  if (m >= 3) return { from: `${y}-03-01`, to: `${y + 1}-02-28` };
  return { from: `${y - 1}-03-01`, to: `${y}-02-28` };
}

function taxYearRange(offset = 0) {
  const now = new Date();
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  let startYear = m >= 3 ? y : y - 1;
  startYear -= offset;
  return { from: `${startYear}-03-01`, to: `${startYear + 1}-02-28` };
}

function last60() {
  const to = new Date();
  const from = new Date(); from.setDate(from.getDate() - 60);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function currentMonth() {
  const now = new Date();
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0');
  return { from: `${y}-${m}-01`, to: now.toISOString().slice(0, 10) };
}

const PRESETS = [
  { id: 'tax0',  label: 'Current Tax Year' },
  { id: 'tax1',  label: 'Previous Tax Year' },
  { id: '60d',   label: 'Last 60 Days' },
  { id: 'month', label: 'This Month' },
];

function presetRange(id) {
  if (id === 'tax0')  return taxYearRange(0);
  if (id === 'tax1')  return taxYearRange(1);
  if (id === '60d')   return last60();
  if (id === 'month') return currentMonth();
  return taxYearRange(0);
}

function fmt(n) {
  return 'R ' + Number(n || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${parseInt(day)} ${months[parseInt(m) - 1]} ${y}`;
}

// ── stat card ─────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, sub, accent }) => (
  <div style={{
    background: '#111',
    borderRadius: 8,
    padding: '14px 16px',
    flex: '1 1 140px',
    borderLeft: `3px solid ${accent || '#c9a84c'}`,
  }}>
    <div style={{ fontSize: 11, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
    <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: '#666', marginTop: 3 }}>{sub}</div>}
  </div>
);

// ── affiliate row ─────────────────────────────────────────────────────────────
const AffRow = ({ aff }) => (
  <div style={{ background: '#111', borderRadius: 8, padding: '12px 16px', marginBottom: 8 }}>
    {/* Name + lead counts */}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>{aff.affiliate_name}</div>
      <div style={{ fontSize: 11, color: '#888' }}>
        {aff.packages_sold} pkg{aff.packages_sold != 1 ? 's' : ''}
      </div>
    </div>
    {/* Lead status pills */}
    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
      {[{l:'Sold', v: aff.leads_sold, c:'#c9a84c'}, {l:'Paid', v: aff.leads_paid, c:'#4caf50'}, {l:'Cancelled', v: aff.leads_cancelled, c:'#555'}].map(s => (
        <div key={s.l} style={{ background: '#1a1a1a', borderRadius: 4, padding: '3px 8px', fontSize: 11, color: s.c }}>
          {s.v} {s.l}
        </div>
      ))}
    </div>
    {/* Financial row */}
    <div style={{ display: 'flex', gap: 8 }}>
      <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 6, padding: '8px 10px' }}>
        <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Revenue</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{fmt(aff.revenue_confirmed)}</div>
      </div>
      <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 6, padding: '8px 10px' }}>
        <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Comm. Paid</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#4caf50' }}>{fmt(aff.commission_paid)}</div>
      </div>
      {Number(aff.commission_outstanding) > 0 && (
        <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 6, padding: '8px 10px' }}>
          <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Comm. Due</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#e6b800' }}>{fmt(aff.commission_outstanding)}</div>
        </div>
      )}
    </div>
  </div>
);

// ── page ──────────────────────────────────────────────────────────────────────
export default function TrainerStats() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();

  const [preset, setPreset]         = useState('tax0');
  const [dateFrom, setDateFrom]     = useState(() => taxYearRange(0).from);
  const [dateTo,   setDateTo]       = useState(() => taxYearRange(0).to);
  const [customRange, setCustomRange] = useState(false);
  const [data, setData]             = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo,   setAppliedTo]   = useState('');

  async function load(from, to) {
    setLoading(true);
    setError('');
    try {
      const res = await apiGetTrainerStats(token, from, to);
      if (!res.success) throw new Error(res.message || 'Error loading stats');
      setData(res.data);
      setAppliedFrom(res.data.from);
      setAppliedTo(res.data.to);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token && !authLoading) { router.push('/login'); return; }
    if (token) load(dateFrom, dateTo);
  }, [token]);

  function selectPreset(id) {
    setPreset(id); setCustomRange(false);
    const r = presetRange(id);
    setDateFrom(r.from); setDateTo(r.to);
    load(r.from, r.to);
  }

  function applyCustom() {
    load(dateFrom, dateTo);
  }

  const t = data?.totals;

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', fontFamily: 'sans-serif', padding: '20px 16px', maxWidth: 680, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 20, color: '#c9a84c' }}>Stats &amp; Reports</h1>
        <button
          onClick={() => router.push('/trainer-dashboard')}
          style={{ background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13 }}
        >
          ← Back
        </button>
      </div>

      {/* Period selector */}
      <div style={{ background: '#111', borderRadius: 8, padding: '12px 14px', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: customRange ? 12 : 0 }}>
          {PRESETS.map(p => (
            <button key={p.id} onClick={() => selectPreset(p.id)} style={{
              background: preset === p.id && !customRange ? '#c9a84c' : '#1a1a1a',
              color:      preset === p.id && !customRange ? '#000' : '#aaa',
              border: '1px solid ' + (preset === p.id && !customRange ? '#c9a84c' : '#333'),
              borderRadius: 6, padding: '6px 12px', fontSize: 12, cursor: 'pointer', flexShrink: 0,
            }}>{p.label}</button>
          ))}
          <button onClick={() => setCustomRange(c => !c)} style={{
            background: customRange ? '#c9a84c' : '#1a1a1a', color: customRange ? '#000' : '#aaa',
            border: '1px solid ' + (customRange ? '#c9a84c' : '#333'),
            borderRadius: 6, padding: '6px 12px', fontSize: 12, cursor: 'pointer',
          }}>Custom</button>
        </div>
        {customRange && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 120px' }}>
              <label style={{ fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 1 }}>From</label>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, color: '#fff', padding: '6px 10px', fontSize: 13 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 120px' }}>
              <label style={{ fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 1 }}>To</label>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, color: '#fff', padding: '6px 10px', fontSize: 13 }} />
            </div>
            <button onClick={applyCustom}
              style={{ background: '#c9a84c', border: 'none', borderRadius: 6, color: '#000', padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}>
              Apply
            </button>
          </div>
        )}
        {appliedFrom && (
          <div style={{ fontSize: 11, color: '#555', marginTop: 8 }}>
            {fmtDate(appliedFrom)} – {fmtDate(appliedTo)}
          </div>
        )}
      </div>

      {error && <div style={{ background: '#2a0a0a', border: '1px solid #c00', borderRadius: 8, padding: 12, color: '#f66', marginBottom: 12 }}>{error}</div>}
      {loading && <div style={{ textAlign: 'center', color: '#666', padding: 40 }}>Loading…</div>}

      {!loading && data && (
        <>
          {/* Revenue summary — SARS: only confirmed sales (transac+paid) count */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            <StatCard label="Revenue" value={fmt(t.revenue_confirmed)} sub={`${Number(t.count_transac)+Number(t.count_paid)} confirmed`} accent="#c9a84c" />
            <StatCard label="Received" value={fmt(t.revenue_received)} sub={`${t.count_paid} paid`} accent="#4caf50" />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
            <StatCard label="Comm. Paid"  value={fmt(t.commission_paid)}        sub={`${t.count_paid} leads`} accent="#4caf50" />
            <StatCard label="Comm. Due"   value={fmt(t.commission_outstanding)} sub={`${t.count_transac} transacted`} accent="#e6b800" />
          </div>

          {/* Lead pipeline breakdown */}
          <div style={{ fontSize: 10, color: '#555', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Lead pipeline</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
            {[
              { label: 'Pending',   count: t.count_pending,   color: '#888',    title: 'Prospects — not revenue' },
              { label: 'Transacted',count: t.count_transac,   color: '#e6b800', title: 'Confirmed — awaiting payment' },
              { label: 'Paid',      count: t.count_paid,      color: '#4caf50', title: 'Revenue received' },
              { label: 'Cancelled', count: t.count_cancelled, color: '#444',    title: 'Void — never revenue' },
            ].map(s => (
              <div key={s.label} title={s.title} style={{ background: '#111', borderRadius: 6, padding: '8px 14px', flex: '1 1 80px', textAlign: 'center', borderBottom: `2px solid ${s.color}` }}>
                <div style={{ fontSize: 18, fontWeight: 700, color: s.color }}>{s.count}</div>
                <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Affiliate breakdown */}
          <h2 style={{ fontSize: 14, color: '#888', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 10px' }}>By Affiliate</h2>
          {data.affiliates.length === 0
            ? <div style={{ color: '#555', fontSize: 13 }}>No affiliate data for this period.</div>
            : data.affiliates.map(a => <AffRow key={a.affiliate_id} aff={a} />)
          }
        </>
      )}
    </div>
  );
}
