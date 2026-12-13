import { useCallback, useEffect, useState } from 'react';
import api from '../api';

const OVERALL = {
  operational: { text: 'All systems operational', cls: 'up' },
  degraded: { text: 'Some systems are running slowly', cls: 'degraded' },
  outage: { text: 'We are experiencing an outage', cls: 'down' },
};
const LABELS = { up: 'Operational', degraded: 'Degraded', down: 'Down', paused: 'Paused', unknown: 'Waiting' };

const duration = (seconds) => {
  if (seconds === null || seconds === undefined) return '-';
  return seconds < 60 ? `${seconds}s` : `${Math.round(seconds / 60)} min`;
};

export default function StatusPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/public/status');
      setData(res.data.data);
      setError('');
    } catch {
      setError('Could not load the status. Please try again shortly.');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const overall = data ? OVERALL[data.overall] : null;

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h1>OpsPulse Status</h1>

      {error && <div className="error">{error}</div>}
      {overall && <div className={`status-banner ${overall.cls}`}>{overall.text}</div>}

      {data && (
        <>
          <div className="panel">
            {data.services.length === 0 && <p className="muted">No services are listed yet.</p>}
            {data.services.map((s, idx) => (
              <div className="status-row" key={idx}>
                <div>
                  <strong>{s.name}</strong>
                  <div className="muted" style={{ fontSize: '.85rem' }}>
                    30-day uptime: {s.uptimePercent30d === null ? '-' : `${s.uptimePercent30d}%`}
                  </div>
                </div>
                <span className={`badge ${s.status}`}>{LABELS[s.status] || s.status}</span>
              </div>
            ))}
          </div>

          <h2>Recent incidents (14 days)</h2>
          {data.incidents.length === 0 ? (
            <p className="muted">No incidents in the last 14 days.</p>
          ) : (
            <div className="panel">
              {data.incidents.map((i, idx) => (
                <div className="status-row" key={idx}>
                  <div>
                    <strong>{i.service}</strong>
                    <div className="muted" style={{ fontSize: '.85rem' }}>
                      {new Date(i.startedAt).toLocaleString()}
                      {i.status === 'resolved' ? ` - lasted ${duration(i.durationSeconds)}` : ' - ongoing'}
                    </div>
                  </div>
                  <span className={`badge ${i.status === 'open' ? 'down' : 'up'}`}>
                    {i.status === 'open' ? 'Ongoing' : 'Resolved'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <p className="muted">
            Last updated {new Date(data.updatedAt).toLocaleTimeString()}. This page refreshes automatically.
          </p>
        </>
      )}
    </div>
  );
}