import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Image from 'next/image';
import { useAuth } from '../context/AuthContext';
import { apiLogin, apiVerify2FA } from '../utils/api';
import styles from './login.module.css';

export default function Login() {
  const { user, login } = useAuth();
  const router = useRouter();

  // Step: 'credentials' | 'setup' | 'verify'
  const [step, setStep]         = useState('credentials');
  const [form, setForm]         = useState({ username: '', password: '' });
  const [tmpToken, setTmpToken] = useState('');
  const [qrUrl, setQrUrl]       = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [mfaCode, setMfaCode]   = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  useEffect(() => { if (user) redirect(user.type); }, [user]);

  const redirect = (type) => {
    const dest = { trainer: '/trainer-dashboard', affiliate: '/affiliate', admin: '/admin', manager: '/admin' };
    router.push(dest[type] || '/');
  };

  // ── Step 1: credentials ──────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.username || !form.password) { setError('Username and password required'); return; }
    setLoading(true);
    try {
      const data = await apiLogin(form.username, form.password);
      if (data.status === 'needs_setup') {
        setTmpToken(data.tmp_token);
        setQrUrl(data.qr_url);
        setTotpSecret(data.secret || '');
        setStep('setup');
      } else if (data.status === 'needs_2fa') {
        setTmpToken(data.tmp_token);
        setStep('verify');
      } else {
        // Normal login (no 2FA for this role)
        login({ id: data.data.id, username: data.data.username, type: data.data.type, token: data.data.token });
        redirect(data.data.type);
      }
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2/3: verify (setup confirm OR regular verify) ──────────────────
  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    if (mfaCode.length !== 6) { setError('Enter the 6-digit code from Google Authenticator'); return; }
    setLoading(true);
    try {
      const data = await apiVerify2FA(tmpToken, mfaCode);
      login({ id: data.data.id, username: data.data.username, type: data.data.type, token: data.data.token });
      redirect(data.data.type);
    } catch (err) {
      setError(err.message || 'Invalid code');
      setMfaCode('');
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = () => { setStep('credentials'); setError(''); setMfaCode(''); };

  // ── 2FA step UI ──────────────────────────────────────────────────────────
  if (step === 'setup' || step === 'verify') {
    return (
      <div className={styles.wrap}>
        <div className={styles.box}>
          <div className={styles.logoWrap}>
            <Image src="/images/zanthebear.png" alt="ZantheBear" width={72} height={72} className={styles.logo} />
          </div>
          <h1 className={styles.title}>ZantheBear</h1>

          {step === 'setup' ? (
            <>
              <p className={styles.sub} style={{ marginBottom: 6 }}>Set up 2-Factor Authentication</p>
              <p style={{ fontSize: '0.78rem', color: '#888', textAlign: 'center', marginBottom: 14, lineHeight: 1.5 }}>
                Scan this QR code with <strong style={{ color: '#aaa' }}>Google Authenticator</strong>, then enter the 6-digit code to activate.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrUrl} alt="2FA QR Code" width={220} height={220} style={{ borderRadius: 8, background: '#fff', padding: 8 }} />
              </div>
              {totpSecret && (
                <div style={{ textAlign: 'center', marginBottom: 14 }}>
                  <p style={{ fontSize: '0.72rem', color: '#666', marginBottom: 4 }}>Can&apos;t scan? Enter this key manually:</p>
                  <code style={{ fontSize: '0.82rem', color: '#c9a84c', letterSpacing: '0.12em', userSelect: 'all', background: '#1a1a1a', padding: '4px 10px', borderRadius: 4 }}>{totpSecret}</code>
                </div>
              )}
            </>
          ) : (
            <p className={styles.sub} style={{ marginBottom: 20 }}>Two-factor authentication</p>
          )}

          {error && <div className="msg-error">{error}</div>}

          <form onSubmit={handleVerify}>
            <div className="form-group">
              <label>{step === 'setup' ? 'Enter code to confirm setup' : '6-digit code'}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={e => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                autoFocus
                style={{ letterSpacing: '0.35em', fontSize: '1.4rem', textAlign: 'center' }}
              />
            </div>
            <button type="submit" className="btn btn-gold" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} disabled={loading || mfaCode.length !== 6}>
              {loading ? 'Verifying…' : step === 'setup' ? 'Activate & Sign In' : 'Verify & Sign In'}
            </button>
            <button type="button" onClick={backToLogin} style={{ width: '100%', marginTop: 10, background: 'none', border: 'none', color: '#555', fontSize: '0.82rem', cursor: 'pointer' }}>
              ← Back to login
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── Credentials step ─────────────────────────────────────────────────────
  return (
    <div className={styles.wrap}>
      <div className={styles.box}>
        <div className={styles.logoWrap}>
          <Image src="/images/zanthebear.png" alt="ZantheBear" width={72} height={72} className={styles.logo} />
        </div>
        <h1 className={styles.title}>ZantheBear</h1>
        <p className={styles.sub}>Sign in to your account</p>

        {error && <div className="msg-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input type="text" value={form.username} onChange={(e) => setForm(f => ({ ...f, username: e.target.value }))} placeholder="Enter username" autoFocus />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={form.password} onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Enter password" />
          </div>
          <button type="submit" className="btn btn-gold" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
