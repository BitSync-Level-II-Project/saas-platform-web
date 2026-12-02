import type { Warehouse } from '../types';

export function OverviewPage({
  warehouses = [],
  supervisorsCount = 0,
  tasksCount = 0,
  openAlertsCount = 0,
  showKpiCards = true,
  customWelcomeNote,
  onViewAlert,
  onNavigateWarehouses,
}: {
  warehouses?: Warehouse[];
  supervisorsCount?: number;
  tasksCount?: number;
  openAlertsCount?: number;
  showKpiCards?: boolean;
  customWelcomeNote?: string;
  onViewAlert?: () => void;
  onNavigateWarehouses?: () => void;
}) {
  const activeWarehouses = warehouses.filter((w) => w.status === 'Active');
  const totalLocations = warehouses.reduce((acc, w) => acc + (w.locations || 0), 0);

  const stats = [
    { label: 'Active warehouses', value: activeWarehouses.length },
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

      <h2 className="section-title">Live warehouses in Supabase</h2>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr>
              <th>Warehouse</th>
              <th>City</th>
              <th>Supervisor</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {warehouses.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                  No warehouses found in the database yet. Open Warehouses to add one.
                </td>
              </tr>
            ) : (
              warehouses.map((w) => (
                <tr key={w.id}>
                  <td>
                    <div
                      className="task-title hover:underline cursor-pointer"
                      onClick={onNavigateWarehouses}
                    >
                      {w.name}
                    </div>
                    <div className="task-code">
                      {w.locations} {w.locations === 1 ? 'location' : 'locations'}
                    </div>
                  </td>
                  <td>{w.city}</td>
                  <td>{w.supervisor || 'Unassigned'}</td>
                  <td>
                    <span className={`pill ${w.status === 'Active' ? 'sup-active' : 'sup-pending'}`}>
                      {w.status}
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
