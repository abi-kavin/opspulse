import { useCallback, useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const LABELS = { up: 'Up', degraded: 'Degraded', down: 'Down', paused: 'Paused', unknown: 'Waiting' };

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

  return (
    <div className="container">
      <div className="topbar">
        <div>
          <h1>OpsPulse</h1>
          <span className="muted">Signed in as {user?.name}</span>
        </div>
        <button className="secondary" onClick={logout}>Log out</button>
      </div>

      {error && <div className="error">{error}</div>}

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
      {services.length === 0 && !error && <p className="muted">No services yet.</p>}

      <div className="grid">
        {services.map((s) => (
          <div key={s._id} className={`card ${s.currentStatus}`}>
            <h3>{s.name}</h3>
            <div className="url">{s.url}</div>
            <span className={`badge ${s.currentStatus}`}>{LABELS[s.currentStatus] || s.currentStatus}</span>
            <div className="muted" style={{ marginTop: 10, fontSize: '.85rem' }}>
              Every {s.intervalSeconds}s
              {s.lastCheckedAt && ` - last check ${new Date(s.lastCheckedAt).toLocaleTimeString()}`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}