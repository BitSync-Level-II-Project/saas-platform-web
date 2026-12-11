import { useEffect, useState } from 'react';
import { siteService } from '../services/siteService';
import type { Site } from '../types';

export function OverviewPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    siteService
      .getSites('', 'All', 1, 100)
      .then((res) => {
        if (isCancelled) return;
        setSites(res.items ?? []);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch(() => {
        if (isCancelled) return;
        setSites([]);
        setLoadError('Could not load sites. Ensure the backend API is running.');
        setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const activeSites = sites.filter((s) => s.status === 'Active');
  const totalLocations = sites.reduce((acc, s) => acc + (s.locations ?? 0), 0);

  const stats = [
    { label: 'Active sites', value: isLoading ? '—' : activeSites.length },
    { label: 'Total locations', value: isLoading ? '—' : totalLocations },
    { label: 'Tasks underway', value: 0 },
    { label: 'Open alerts', value: 0 },
  ];

  return (
    <div className="page">
      <h1 className="page-title">Operations overview</h1>
      <p className="page-sub">A clear view of your sites and work.</p>

      <div className="stat-grid">
        {stats.map((s) => (
          <div key={s.label} className="card stat-card">
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>

      {loadError && (
        <div className="card alert-card" role="alert">
          <div>
            <h3>Backend offline</h3>
            <p className="muted">{loadError}</p>
          </div>
        </div>
      )}

      <h2 className="section-title">Work across your sites</h2>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr><th>Site</th><th>Supervisor</th><th>Status</th><th>Locations</th></tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={4} className="muted">Loading sites…</td>
              </tr>
            ) : sites.length === 0 ? (
              <tr>
                <td colSpan={4} className="muted">
                  {loadError ? 'No site data available while offline.' : 'No sites registered yet.'}
                </td>
              </tr>
            ) : (
              sites.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="task-title">{s.name}</div>
                    <div className="task-code">{s.city}</div>
                  </td>
                  <td>{s.supervisor || 'Unassigned'}</td>
                  <td>
                    <span className={`pill ${s.status === 'Active' ? 'sup-active' : 'sup-pending'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td>
                    {s.locations} {s.locations === 1 ? 'location' : 'locations'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="muted summary-line">Detailed progress and worker activity are under Tasks → Progress.</p>
    </div>
  );
}
