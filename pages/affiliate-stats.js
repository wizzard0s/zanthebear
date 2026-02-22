import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { apiGetAffiliateStats, formatPrice } from '../utils/api';

// ── date helpers ───────────────────────────────────────────────────────────────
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

function fmtDate(d) {
  if (!d) return '';
  const [y, mo, day] = d.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${parseInt(day)} ${months[parseInt(mo)-1]} ${y}`;
}

// ── components ────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, sub, accent }) => (
  <div style={{
    background: '#111', borderRadius: 8, padding: '14px 16px',
    flex: '1 1 140px', borderLeft: `3px solid ${accent || '#c9a84c'}`,
  }}>
    <div style={{ fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{label}</div>
    <div style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: '#666', marginTop: 3 }}>{sub}</div>}
  </div>
);

const MiniCount = ({ label, count, color }) => (
  <div style={{ background: '#1a1a1a', borderRadius: 6, padding: '6px 12px', textAlign: 'center', flex: '1 1 60px', borderBottom: `2px solid ${color}` }}>
    <div style={{ fontSize: 16, fontWeight: 700, color }}>{count}</div>
    <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
  </div>
);

const TrainerCard = ({ t }) => (
  <div style={{ background: '#111', borderRadius: 8, padding: '12px 14px', marginBottom: 8 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
      <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{t.trainer_name}</span>
      <span style={{ fontSize: 12, color: '#555' }}>{t.lead_count} lead{t.lead_count != 1 ? 's' : ''}</span>
    </div>
    {/* Lead status counts */}
    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
      <MiniCount label="Pending"   count={t.count_pending}   color="#888" />
      <MiniCount label="Transacted" count={t.count_transac}  color="#e6b800" />
      <MiniCount label="Paid"      count={t.count_paid}      color="#4caf50" />
      <MiniCount label="Cancelled" count={t.count_cancelled} color="#444" />
    </div>
    {/* Commission */}
    <div style={{ display: 'flex', gap: 8 }}>
      <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 6, padding: '8px 10px' }}>
        <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Comm. Paid</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#4caf50' }}>{formatPrice(t.commission_paid)}</div>
      </div>
      {Number(t.commission_outstanding) > 0 && (
        <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 6, padding: '8px 10px' }}>
          <div style={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Comm. Due</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#e6b800' }}>{formatPrice(t.commission_outstanding)}</div>
        </div>
      )}
    </div>
  </div>
);

// ── period presets ─────────────────────────────────────────────────────────────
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

// ── page ──────────────────────────────────────────────────────────────────────
export default function AffiliateStats() {
  const router = useRouter();
  const { token, loading: authLoading } = useAuth();

  const [preset, setPreset]   = useState('tax0');
  const [dateFrom, setDateFrom] = useState(() => taxYearRange(0).from);
  const [dateTo,   setDateTo]   = useState(() => taxYearRange(0).to);
  const [customRange, setCustomRange] = useState(false);

  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo,   setAppliedTo]   = useState('');

  useEffect(() => {
    if (!token && !authLoading) { router.push('/login'); return; }
    if (token) load(dateFrom, dateTo);
  }, [token]);

  async function load(from, to) {
    setLoading(true); setError('');
    try {
      const res = await apiGetAffiliateStats(token, from, to);
      if (!res.success) throw new Error(res.message || 'Failed to load stats');
      setData(res.data);
      setAppliedFrom(res.data.from);
      setAppliedTo(res.data.to);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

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
        <h1 style={{ margin: 0, fontSize: 20, color: '#c9a84c' }}>My Stats</h1>
        <button onClick={() => router.push('/affiliate')}
          style={{ background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13 }}>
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

      {error  && <div style={{ background: '#2a0a0a', border: '1px solid #c00', borderRadius: 8, padding: 12, color: '#f66', marginBottom: 12 }}>{error}</div>}
      {loading && <div style={{ textAlign: 'center', color: '#666', padding: 40 }}>Loading…</div>}

      {!loading && data && (
        <>
          {/* Commission summary */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            <StatCard label="Earned"      value={formatPrice(t.commission_total)}       sub={`${t.lead_count} leads`} accent="#c9a84c" />
            <StatCard label="Comm. Paid"  value={formatPrice(t.commission_paid)}        sub={`${t.count_paid} paid`} accent="#4caf50" />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
            <StatCard label="Comm. Due"   value={formatPrice(t.commission_outstanding)} sub={`${t.count_transac} transacted`} accent="#e6b800" />
            <StatCard label="Pending"     value={formatPrice(t.commission_pending)}     sub={`${t.count_pending} pending`} accent="#888" />
          </div>

          {/* Lead pipeline */}
          <div style={{ fontSize: 10, color: '#555', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Lead pipeline</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
            <MiniCount label="Pending"    count={t.count_pending}   color="#888" />
            <MiniCount label="Transacted" count={t.count_transac}   color="#e6b800" />
            <MiniCount label="Paid"       count={t.count_paid}      color="#4caf50" />
            <MiniCount label="Cancelled"  count={t.count_cancelled} color="#444" />
          </div>

          {/* Per-trainer breakdown */}
          <h2 style={{ fontSize: 14, color: '#888', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 10px' }}>By Trainer</h2>
          {data.trainers.length === 0
            ? <div style={{ color: '#555', fontSize: 13 }}>No data for this period.</div>
            : data.trainers.map(t => <TrainerCard key={t.trainer_id} t={t} />)
          }
        </>
      )}
    </div>
  );
}
