import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api';

const RANGES = ['24h', '7d', '30d'];

const show = (value, unit = '') => (value === null || value === undefined ? '-' : `${value}${unit}`);

const formatDuration = (seconds) => {
  if (seconds === null || seconds === undefined) return '-';
  return seconds < 60 ? `${seconds}s` : `${Math.round(seconds / 60)} min`;
};

export default function ServiceDetail() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [stats, setStats] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [range, setRange] = useState('24h');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [svc, st, ch, inc] = await Promise.all([
        api.get(`/services/${id}`),
        api.get(`/services/${id}/stats`, { params: { range } }),
        api.get(`/services/${id}/checks`, { params: { limit: 100 } }),
        api.get('/incidents'),
      ]);
      setService(svc.data.data);
      setStats(st.data.data);
      setChecks(ch.data.data);
      setIncidents(inc.data.data.filter((i) => i.service?._id === id));
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load this service');
    }
  }, [id, range]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  // Oldest first; a failed check has no latency, so the line shows a gap
  const chartData = [...checks].reverse().map((c) => ({
    time: new Date(c.checkedAt).toLocaleTimeString(),
    ms: c.success ? c.responseTimeMs : null,
  }));

  return (
    <div className="container">
      <p><Link to="/">&larr; Back to dashboard</Link></p>
      {error && <div className="error">{error}</div>}

      {service && (
        <>
          <h1 style={{ marginBottom: 4 }}>{service.name}</h1>
          <div className="muted">{service.url}</div>
          <span className={`badge ${service.currentStatus}`}>{service.currentStatus}</span>
        </>
      )}

      <div className="range-bar">
        {RANGES.map((r) => (
          <button key={r} className={r === range ? '' : 'secondary'} onClick={() => setRange(r)}>{r}</button>
        ))}
      </div>

      {stats && (
        <div className="tiles">
          <div className="tile"><div className="muted">Uptime</div><div className="value">{show(stats.uptimePercent, '%')}</div></div>
          <div className="tile"><div className="muted">Avg latency</div><div className="value">{show(stats.avgLatencyMs, ' ms')}</div></div>
          <div className="tile"><div className="muted">Max latency</div><div className="value">{show(stats.maxLatencyMs, ' ms')}</div></div>
          <div className="tile"><div className="muted">Incidents</div><div className="value">{stats.incidentCount}</div></div>
          <div className="tile"><div className="muted">Avg recovery</div><div className="value">{formatDuration(stats.mttrSeconds)}</div></div>
        </div>
      )}

      <h2>Response time (latest 100 checks)</h2>
      <div className="panel chart-box">
        {chartData.length === 0 ? (
          <p className="muted">No checks yet. The first one runs within a minute.</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#94a3b8" minTickGap={40} />
              <YAxis stroke="#94a3b8" unit=" ms" />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
              <Line type="monotone" dataKey="ms" name="Response time" stroke="#3b82f6" dot={false} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <h2>Incidents</h2>
      {incidents.length === 0 ? (
        <p className="muted">No incidents for this service.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Status</th><th>Started</th><th>Resolved</th><th>Duration</th><th>Cause</th></tr>
            </thead>
            <tbody>
              {incidents.map((i) => (
                <tr key={i._id}>
                  <td><span className={`badge ${i.status === 'open' ? 'down' : 'up'}`}>{i.status}</span></td>
                  <td>{new Date(i.startedAt).toLocaleString()}</td>
                  <td>{i.resolvedAt ? new Date(i.resolvedAt).toLocaleString() : '-'}</td>
                  <td>{formatDuration(i.durationSeconds)}</td>
                  <td>{i.reason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}