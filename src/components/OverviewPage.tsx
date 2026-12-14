import type { Site } from '../types';

export function OverviewPage({
  sites = [],
  supervisorsCount = 0,
  tasksCount = 0,
  openAlertsCount = 0,
  showKpiCards = true,
  customWelcomeNote,
  onViewAlert,
  onNavigateSites,
}: {
  sites?: Site[];
  supervisorsCount?: number;
  tasksCount?: number;
  openAlertsCount?: number;
  showKpiCards?: boolean;
  customWelcomeNote?: string;
  onViewAlert?: () => void;
  onNavigateSites?: () => void;
}) {
  const activeSites = sites.filter((s) => s.status === 'Active');
  const totalLocations = sites.reduce((acc, s) => acc + (s.locations || 0), 0);

  const stats = [
    { label: 'Active sites', value: activeSites.length },
    { label: 'Total locations', value: totalLocations },
    { label: 'Supervisors', value: supervisorsCount },
    { label: 'Tasks tracked', value: tasksCount },
  ];

  return (
    <div className="page">
      <h1 className="page-title">Operations overview</h1>
      <p className="page-sub">Live site overview synced with your shared Supabase database.</p>

      {customWelcomeNote && (
        <div
          className="card"
          style={{
            marginBottom: '1rem',
            padding: '12px 16px',
            background: '#f5f3ff',
            borderColor: '#ddd6fe',
            color: '#4338ca',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          {customWelcomeNote}
        </div>
      )}

      {showKpiCards && (
        <div className="stat-grid">
          {stats.map((s) => (
            <div key={s.label} className="card stat-card">
              <span>{s.label}</span>
              <strong>{s.value}</strong>
            </div>
          ))}
        </div>
      )}

      {openAlertsCount > 0 && (
        <div className="card alert-card">
          <div>
            <h3>{openAlertsCount} open alert{openAlertsCount === 1 ? '' : 's'} require attention</h3>
            <p className="muted">Review open operational and account alerts in your queue.</p>
          </div>
          <button type="button" className="secondary-btn cursor-pointer" onClick={onViewAlert}>
            View alerts
          </button>
        </div>
      )}

      <h2 className="section-title">Live sites in Supabase</h2>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr>
              <th>Site</th>
              <th>City</th>
              <th>Supervisor</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {sites.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                  No sites found in the database yet. Open Sites to add one.
                </td>
              </tr>
            ) : (
              sites.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div
                      className="task-title hover:underline cursor-pointer"
                      onClick={onNavigateSites}
                    >
                      {s.name}
                    </div>
                    <div className="task-code">
                      {s.locations} {s.locations === 1 ? 'location' : 'locations'}
                    </div>
                  </td>
                  <td>{s.city}</td>
                  <td>{s.supervisor || 'Unassigned'}</td>
                  <td>
                    <span className={`pill ${s.status === 'Active' ? 'sup-active' : 'sup-pending'}`}>
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
