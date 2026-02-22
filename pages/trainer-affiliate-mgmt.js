import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import {
  apiGetMyAffiliates, apiGetMyPackages,
  apiGetAffiliatePackagePermissions, apiToggleAffiliatePackage,
  formatPrice
} from '../utils/api';

export default function TrainerAffiliateMgmt() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [affiliates, setAffiliates] = useState([]);
  const [myPackages, setMyPackages] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [selectedAffiliate, setSelectedAffiliate] = useState('');

  useEffect(() => {
    if (!token && !loading) { router.push('/login'); return; }
    if (token) load();
  }, [token]);

  const load = async () => {
    setLoading(true);
    try {
      const [affData, pkgData, permData] = await Promise.all([
        apiGetMyAffiliates(token),
        apiGetMyPackages(token),
        apiGetAffiliatePackagePermissions(token),
      ]);
      setAffiliates(affData.data || []);
      setMyPackages(pkgData.data || []);
      const map = {};
      (permData.data || []).forEach(p => {
        map[`${p.affiliate_id}_${p.package_id}`] = parseInt(p.is_active) === 1;
      });
      setPermissions(map);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePkgToggle = async (affiliateId, packageId, currentVal) => {
    const key = `${affiliateId}_${packageId}`;
    const newVal = currentVal ? 0 : 1;
    setPermissions(prev => ({ ...prev, [key]: newVal === 1 }));
    try {
      await apiToggleAffiliatePackage(token, { affiliateId, packageId, isActive: newVal });
    } catch (err) {
      setPermissions(prev => ({ ...prev, [key]: currentVal }));
      setError(err.message);
    }
  };

  if (!user) return null;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>👥 Affiliate Management</h1>
        <button onClick={() => router.push('/trainer-dashboard')} style={{ fontSize: '0.85rem', background: 'transparent', border: '1px solid #c9a84c', color: '#c9a84c', borderRadius: '6px', padding: '6px 14px', cursor: 'pointer' }}>
          ← Back
        </button>
      </div>

      {error && <div className="msg-error">{error}</div>}

      <div className="card">
        <div className="section-header">
          <h2>Package Access</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Control which packages each affiliate can sell
          </span>
        </div>

        {loading ? (
          <p className="no-data">Loading…</p>
        ) : affiliates.length === 0 ? (
          <p className="no-data">No affiliates assigned to you yet. Contact your manager.</p>
        ) : (
          <>
            <div className="filter-bar" style={{ marginBottom: '1.25rem' }}>
              <select
                className="filter-select"
                value={selectedAffiliate}
                onChange={e => setSelectedAffiliate(e.target.value)}
                style={{ minWidth: 220 }}
              >
                <option value="">— Select an affiliate —</option>
                {affiliates.map(a => (
                  <option key={a.id} value={a.id}>{a.username}{a.cell ? ` · ${a.cell}` : ''}</option>
                ))}
              </select>
            </div>

            {selectedAffiliate ? (
              myPackages.length === 0 ? (
                <p className="no-data">No packages assigned to you yet. Contact your manager.</p>
              ) : (
                <div className="pkg-table">
                  {myPackages.map(pkg => {
                    const key = `${selectedAffiliate}_${pkg.id}`;
                    const enabled = permissions[key] === true;
                    return (
                      <div key={pkg.id} className="pkg-row" style={{ flexDirection: 'column', alignItems: 'stretch', padding: '8px 12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="pkg-name" style={{ fontSize: '0.85rem' }}>{pkg.name}</span>
                          <span style={{ color: '#22c55e', fontWeight: 600, fontSize: '0.85rem' }}>{formatPrice(pkg.price)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                            <span style={{ position: 'relative', display: 'inline-block', width: '30px', height: '16px' }}>
                              <input type="checkbox" checked={enabled} onChange={() => handlePkgToggle(parseInt(selectedAffiliate), pkg.id, enabled)} style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }} />
                              <span style={{ position: 'absolute', inset: 0, background: enabled ? '#22c55e' : '#374151', borderRadius: '16px', transition: 'background 0.2s' }} />
                              <span style={{ position: 'absolute', top: '2px', left: enabled ? '16px' : '2px', width: '12px', height: '12px', background: '#fff', borderRadius: '50%', transition: 'left 0.2s' }} />
                            </span>
                            <span style={{ fontSize: '0.7rem', color: enabled ? '#22c55e' : '#6b7280' }}>{enabled ? 'Allowed' : 'Restricted'}</span>
                          </label>
                          <span style={{ color: '#ef4444', fontSize: '0.78rem', fontWeight: 500 }}>{formatPrice(pkg.commission)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <p className="no-data" style={{ fontSize: '0.85rem' }}>
                Select an affiliate above to manage their package access.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
