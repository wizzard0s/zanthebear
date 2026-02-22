import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import {
  apiGetSchedule, apiSaveDay, apiToggleDay, apiDeleteDay,
  apiGetSpecialDays, apiSaveSpecialDay, apiDeleteSpecialDay
} from '../utils/api';

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

export default function TrainerAvailability() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [schedule, setSchedule] = useState([]);
  const [editingDay, setEditingDay] = useState(null);

  const [specialDays, setSpecialDays] = useState([]);
  const [showSpecialForm, setShowSpecialForm] = useState(false);
  const [specialForm, setSpecialForm] = useState({ date: '', isWorking: '0', startTime: '', endTime: '', notes: '' });

  useEffect(() => {
    if (!token && !loading) { router.push('/login'); return; }
    if (token) load();
  }, [token]);

  const load = async () => {
    setLoading(true);
    try {
      const [schedData, specData] = await Promise.all([
        apiGetSchedule(token),
        apiGetSpecialDays(token),
      ]);
      setSchedule(schedData.data || []);
      setSpecialDays(specData.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const flash = (msg) => { setMessage(msg); setTimeout(() => setMessage(''), 3000); };

  const dayConfig = (day) => schedule.find(s => s.day_of_week === day);

  const handleSaveDay = async () => {
    if (!editingDay.start || !editingDay.end) return;
    try {
      await apiSaveDay(token, { dayOfWeek: editingDay.day, startTime: editingDay.start, endTime: editingDay.end });
      flash('Schedule saved');
      const data = await apiGetSchedule(token);
      setSchedule(data.data || []);
      setEditingDay(null);
    } catch (err) { setError(err.message); }
  };

  const handleToggleDay = async (id, current) => {
    try {
      await apiToggleDay(token, id, { isActive: current ? 0 : 1 });
      const data = await apiGetSchedule(token);
      setSchedule(data.data || []);
    } catch (err) { setError(err.message); }
  };

  const handleDeleteDay = async (id) => {
    try {
      await apiDeleteDay(token, id);
      setSchedule(prev => prev.filter(s => s.id !== id));
    } catch (err) { setError(err.message); }
  };

  const handleSaveSpecial = async (e) => {
    e.preventDefault();
    try {
      await apiSaveSpecialDay(token, {
        date: specialForm.date,
        isWorking: parseInt(specialForm.isWorking),
        startTime: specialForm.isWorking === '1' ? specialForm.startTime : null,
        endTime:   specialForm.isWorking === '1' ? specialForm.endTime   : null,
        notes: specialForm.notes,
      });
      flash('Special day saved');
      const data = await apiGetSpecialDays(token);
      setSpecialDays(data.data || []);
      setShowSpecialForm(false);
      setSpecialForm({ date: '', isWorking: '0', startTime: '', endTime: '', notes: '' });
    } catch (err) { setError(err.message); }
  };

  const handleDeleteSpecial = async (id) => {
    try {
      await apiDeleteSpecialDay(token, id);
      setSpecialDays(prev => prev.filter(s => s.id !== id));
    } catch (err) { setError(err.message); }
  };

  if (!user) return null;

  return (
    <div className="page-wrap">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span></span>
        <h1>🗓️ Availability</h1>
      </div>

      {error   && <div className="msg-error">{error}</div>}
      {message && <div className="msg-success">{message}</div>}

      {/* Weekly Schedule */}
      <div className="card">
        <div className="section-header">
          <h2>Weekly Schedule</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Set your regular working hours per day</span>
        </div>

        {loading ? (
          <p className="no-data">Loading…</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {DAYS.map(day => {
              const cfg = dayConfig(day);
              const isEditing = editingDay?.day === day;
              return (
                <div key={day} style={{
                  display: 'flex', alignItems: 'center', gap: '0.75rem',
                  padding: '0.6rem 0.75rem',
                  background: 'rgba(255,255,255,0.04)',
                  borderRadius: 6,
                  flexWrap: 'wrap',
                }}>
                  <span style={{ width: 100, fontWeight: 600, fontSize: '0.88rem', flexShrink: 0 }}>{day}</span>

                  {isEditing ? (
                    <>
                      <input type="time" value={editingDay.start}
                        onChange={e => setEditingDay(d => ({ ...d, start: e.target.value }))}
                        style={{ padding: '4px 8px', fontSize: '0.82rem', width: 110 }} />
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
                      <input type="time" value={editingDay.end}
                        onChange={e => setEditingDay(d => ({ ...d, end: e.target.value }))}
                        style={{ padding: '4px 8px', fontSize: '0.82rem', width: 110 }} />
                      <button className="btn btn-primary" style={{ fontSize: '0.75rem', padding: '5px 14px' }} onClick={handleSaveDay}>Save</button>
                      <button className="btn btn-ghost"   style={{ fontSize: '0.75rem', padding: '5px 10px' }} onClick={() => setEditingDay(null)}>Cancel</button>
                    </>
                  ) : cfg ? (
                    <>
                      <span style={{ fontSize: '0.85rem', color: cfg.is_active ? 'var(--gold)' : 'var(--text-muted)', minWidth: 130 }}>
                        {cfg.start_time.slice(0,5)} – {cfg.end_time.slice(0,5)}
                      </span>
                      <span className={`pill ${cfg.is_active ? 'pill-paid' : 'pill-danger'}`} style={{ fontSize: '0.7rem' }}>
                        {cfg.is_active ? 'Active' : 'Off'}
                      </span>
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost" style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                          onClick={() => setEditingDay({ day, start: cfg.start_time.slice(0,5), end: cfg.end_time.slice(0,5) })}>Edit</button>
                        <button className="btn btn-ghost" style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                          onClick={() => handleToggleDay(cfg.id, cfg.is_active)}>
                          {cfg.is_active ? 'Set Off' : 'Activate'}
                        </button>
                        <button className="btn btn-danger" style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                          onClick={() => handleDeleteDay(cfg.id)}>Remove</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', flex: 1 }}>Not set</span>
                      <button className="btn btn-ghost" style={{ fontSize: '0.75rem', padding: '5px 14px', marginLeft: 'auto' }}
                        onClick={() => setEditingDay({ day, start: '08:00', end: '17:00' })}>+ Set hours</button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Special Days */}
      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="section-header">
          <h2>Special Days</h2>
          <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }}
            onClick={() => { setShowSpecialForm(true); setSpecialForm({ date: '', isWorking: '0', startTime: '', endTime: '', notes: '' }); }}>
            + Add
          </button>
        </div>

        {showSpecialForm && (
          <form onSubmit={handleSaveSpecial} style={{
            background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '1rem', marginBottom: '0.75rem',
            display: 'flex', flexDirection: 'column', gap: '0.75rem',
          }}>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div className="form-group" style={{ margin: 0, flex: '1 1 130px' }}>
                <label className="form-label">Date</label>
                <input type="date" className="form-input" required
                  value={specialForm.date} onChange={e => setSpecialForm(f => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="form-group" style={{ margin: 0, flex: '1 1 130px' }}>
                <label className="form-label">Type</label>
                <select className="form-input" value={specialForm.isWorking}
                  onChange={e => setSpecialForm(f => ({ ...f, isWorking: e.target.value }))}>
                  <option value="0">Day Off</option>
                  <option value="1">Custom Hours</option>
                </select>
              </div>
              {specialForm.isWorking === '1' && (
                <>
                  <div className="form-group" style={{ margin: 0, flex: '1 1 100px' }}>
                    <label className="form-label">Start</label>
                    <input type="time" className="form-input" required
                      value={specialForm.startTime} onChange={e => setSpecialForm(f => ({ ...f, startTime: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ margin: 0, flex: '1 1 100px' }}>
                    <label className="form-label">End</label>
                    <input type="time" className="form-input" required
                      value={specialForm.endTime} onChange={e => setSpecialForm(f => ({ ...f, endTime: e.target.value }))} />
                  </div>
                </>
              )}
              <div className="form-group" style={{ margin: 0, flex: '2 1 180px' }}>
                <label className="form-label">Notes</label>
                <input type="text" className="form-input" placeholder="e.g. Public holiday"
                  value={specialForm.notes} onChange={e => setSpecialForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" style={{ fontSize: '0.8rem' }}>Save</button>
              <button type="button" className="btn btn-ghost" style={{ fontSize: '0.8rem' }} onClick={() => setShowSpecialForm(false)}>Cancel</button>
            </div>
          </form>
        )}

        {specialDays.length === 0 ? (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.5rem 0 0' }}>No special days added yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {specialDays.map(sd => (
              <div key={sd.id} style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.04)',
                borderRadius: 6, flexWrap: 'wrap',
              }}>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', minWidth: 100 }}>{sd.special_date}</span>
                <span className={`pill ${sd.is_working ? 'pill-paid' : 'pill-danger'}`} style={{ fontSize: '0.7rem' }}>
                  {sd.is_working ? `Custom: ${sd.start_time?.slice(0,5)} – ${sd.end_time?.slice(0,5)}` : 'Day Off'}
                </span>
                {sd.notes && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', flex: 1 }}>{sd.notes}</span>}
                <button className="btn btn-danger" style={{ fontSize: '0.72rem', padding: '4px 10px', marginLeft: 'auto' }}
                  onClick={() => handleDeleteSpecial(sd.id)}>Remove</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
