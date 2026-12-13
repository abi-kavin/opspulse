import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const LABELS = { up: 'Up', degraded: 'Degraded', down: 'Down', paused: 'Paused', unknown: 'Waiting' };
const EMPTY_FORM = { name: '', url: '', intervalSeconds: 60 };

const show = (value, unit = '') => (value === null || value === undefined ? '-' : `${value}${unit}`);

const formatMttr = (seconds) => {
  if (seconds === null || seconds === undefined) return '-';
  return seconds < 60 ? `${seconds}s` : `${Math.round(seconds / 60)} min`;
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, list] = await Promise.all([api.get('/dashboard/summary'), api.get('/services')]);
      setSummary(s.data.data);
      setServices(list.data.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load data. Is the backend running?');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000); // refresh every 10 seconds
    return () => clearInterval(timer);
  }, [load]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const addService = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await api.post('/services', { ...form, intervalSeconds: Number(form.intervalSeconds) });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (err) {
      const data = err.response?.data;
      setFormError(data?.errors?.join(', ') || data?.message || 'Could not save the service');
    } finally {
      setSaving(false);
    }
  };

  const togglePause = async (service) => {
    try {
      await api.put(`/services/${service._id}`, { isActive: !service.isActive });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update the service');
    }
  };

  const removeService = async (service) => {
    if (!window.confirm(`Delete "${service.name}" and all of its history?`)) return;
    try {
      await api.delete(`/services/${service._id}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete the service');
    }
  };

  return (
    <div className="container">
      <div className="topbar">
        <div>
          <h1>OpsPulse</h1>
          <span className="muted">Signed in as {user?.name}</span>
        </div>
        <div className="actions">
          <Link className="navlink" to="/demo">Demo</Link>
          <a className="navlink" href="/status" target="_blank" rel="noreferrer">Status page</a>
          <button onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : 'Add service'}</button>
          <button className="secondary" onClick={logout}>Log out</button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {showForm && (
        <form className="panel" onSubmit={addService}>
          <h3 style={{ marginTop: 0 }}>Add a service to monitor</h3>
          {formError && <div className="error">{formError}</div>}
          <div className="form-row">
            <div>
              <label htmlFor="svc-name">Name</label>
              <input id="svc-name" name="name" value={form.name} onChange={onChange} placeholder="My API" required />
            </div>
            <div>
              <label htmlFor="svc-url">URL</label>
              <input id="svc-url" name="url" value={form.url} onChange={onChange} placeholder="https://example.com/health" required />
            </div>
            <div>
              <label htmlFor="svc-interval">Check every (seconds)</label>
              <input id="svc-interval" name="intervalSeconds" type="number" min="30" max="3600" value={form.intervalSeconds} onChange={onChange} required />
            </div>
          </div>
          <button type="submit" disabled={saving} style={{ marginTop: 16 }}>
            {saving ? 'Saving...' : 'Save service'}
          </button>
        </form>
      )}

      {summary && (
        <div className="tiles">
          <div className="tile"><div className="muted">Services</div><div className="value">{summary.totalServices}</div></div>
          <div className="tile"><div className="muted">Open incidents</div><div className="value">{summary.openIncidents}</div></div>
          <div className="tile"><div className="muted">Uptime (24h)</div><div className="value">{show(summary.uptimePercent24h, '%')}</div></div>
          <div className="tile"><div className="muted">Avg latency (24h)</div><div className="value">{show(summary.avgLatencyMs24h, ' ms')}</div></div>
          <div className="tile"><div className="muted">Avg recovery time</div><div className="value">{formatMttr(summary.mttrSeconds)}</div></div>
        </div>
      )}

      <h2>Services</h2>
      {services.length === 0 && !error && <p className="muted">No services yet. Click "Add service" to start monitoring.</p>}

      <div className="grid">
        {services.map((s) => (
          <div key={s._id} className={`card ${s.currentStatus}`}>
            <h3><Link to={`/services/${s._id}`}>{s.name}</Link></h3>
            <div className="url">{s.url}</div>
            <span className={`badge ${s.currentStatus}`}>{LABELS[s.currentStatus] || s.currentStatus}</span>
            <div className="muted" style={{ marginTop: 10, fontSize: '.85rem' }}>
              Every {s.intervalSeconds}s
              {s.lastCheckedAt && ` - last check ${new Date(s.lastCheckedAt).toLocaleTimeString()}`}
            </div>
            <div className="actions" style={{ marginTop: 12 }}>
              <button className="secondary small" onClick={() => togglePause(s)}>{s.isActive ? 'Pause' : 'Resume'}</button>
              <button className="danger small" onClick={() => removeService(s)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}