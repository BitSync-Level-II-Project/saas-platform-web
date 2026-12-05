import { siteProgress } from './monitorData';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function OverviewPage() {
  const stats = [
    { label: 'Active sites', value: siteProgress.length },
    { label: 'Tasks underway', value: sum(siteProgress.map((s) => s.total - s.completed)) },
    { label: 'Open alerts', value: sum(siteProgress.map((s) => s.openAlerts)) },
    { label: 'Records received', value: sum(siteProgress.map((s) => s.recordsReceived)) },
  ];
  const alertSite = siteProgress.find((s) => s.openAlerts > 0);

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

      {alertSite && (
        <div className="card alert-card">
          <div>
            <h3>Equipment reading outside range</h3>
            <p className="muted">{alertSite.site} site · Supervisor notified</p>
          </div>
          <button type="button" className="secondary-btn">View alert</button>
        </div>
      )}

      <h2 className="section-title">Work across your sites</h2>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr><th>Site</th><th>Supervisor</th><th>Tasks complete</th><th>Attention</th></tr>
          </thead>
          <tbody>
            {siteProgress.map((s) => (
              <tr key={s.site}>
                <td>
                  <div className="task-title">{s.site} site</div>
                  <div className="task-code">{s.locations} locations</div>
                </td>
                <td>{s.supervisor}</td>
                <td>{s.completed} of {s.total}</td>
                <td>
                  {s.openAlerts > 0
                    ? <span className="link-btn">{s.openAlerts} open alerts</span>
                    : <span className="muted">No alerts</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted summary-line">Detailed progress and worker activity are under Tasks → Progress.</p>
    </div>
  );
}
