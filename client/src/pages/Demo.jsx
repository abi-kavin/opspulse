import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

const LABELS = { up: 'Up', degraded: 'Degraded', down: 'Down', paused: 'Paused', unknown: 'Waiting' };

// Share one in-flight request, so React StrictMode cannot create the demo service twice
let pendingSetup = null;
const ensureDemoService = () => {
  if (!pendingSetup) {
    pendingSetup = api.post('/demo/setup').finally(() => {
      pendingSetup = null;
    });
  }
  return pendingSetup;
};

export default function Demo() {
  const [serviceId, setServiceId] = useState(null);
  const [service, setService] = useState(null);
  const [failing, setFailing] = useState(false);
  const [openIncident, setOpenIncident] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async (id) => {
    try {
      const [svc, state, inc] = await Promise.all([
        api.get(`/services/${id}`),
        api.get('/demo/state'),
        api.get('/incidents', { params: { status: 'open' } }),
      ]);
      setService(svc.data.data);
      setFailing(state.data.data.failing);
      setOpenIncident(inc.data.data.find((i) => i.service?._id === id) || null);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the demo');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer;

    ensureDemoService()
      .then((res) => {
        if (cancelled) return;
        const id = res.data.data.service._id;
        setServiceId(id);
        refresh(id);
        timer = setInterval(() => refresh(id), 5000);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || 'Could not set up the demo');
      });

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [refresh]);

  const act = async (action) => {
    setBusy(true);
    try {
      await api.post(`/demo/${action}`);
      await refresh(serviceId);
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <p><Link to="/">&larr; Back to dashboard</Link></p>
      <h1>Live demo: break and fix a service</h1>
      <p className="muted">
        OpsPulse is monitoring a built-in demo API. Break it, watch OpsPulse react, then fix it.
      </p>

      {error && <div className="error">{error}</div>}

      {service && (
        <div className={`card ${service.currentStatus}`} style={{ marginBottom: 24 }}>
          <h2 style={{ marginTop: 0 }}>{service.name}</h2>
          <span className={`badge ${service.currentStatus}`}>
            {LABELS[service.currentStatus] || service.currentStatus}
          </span>
          <p className="muted">
            The demo endpoint is currently <strong>{failing ? 'FAILING (HTTP 503)' : 'healthy (HTTP 200)'}</strong>
          </p>
          <p className="muted">
            Failed checks in a row: {service.consecutiveFailures} / {service.failureThreshold}
            {service.lastCheckedAt && ` - last check ${new Date(service.lastCheckedAt).toLocaleTimeString()}`}
          </p>
          {openIncident && (
            <div className="error">
              Incident open since {new Date(openIncident.startedAt).toLocaleTimeString()}
            </div>
          )}
          <div className="actions">
            <button className="danger" disabled={busy || failing} onClick={() => act('break')}>
              Break the service
            </button>
            <button disabled={busy || !failing} onClick={() => act('fix')}>
              Fix the service
            </button>
          </div>
        </div>
      )}

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>What to expect</h3>
        <ol>
          <li>Click <strong>Break the service</strong>. The demo endpoint starts returning errors.</li>
          <li>Within about a minute, two checks fail in a row. The card turns red and an incident opens.</li>
          <li>Click <strong>Fix the service</strong>. The next successful check turns it green and closes the incident.</li>
          <li>
            See the same events on <Link to="/">the dashboard</Link> and on the public{' '}
            <a href="/status" target="_blank" rel="noreferrer">status page</a>.
          </li>
        </ol>
      </div>
    </div>
  );
}