import { DevicesPanel } from './DevicesPanel';
import { useState } from 'react';
import type { Task } from './taskTypes';
import { siteProgress, workers } from './monitorData';
import type { Activity } from './monitorData';

export function ProgressPanel({ tasks }: { tasks: Task[] }) {
  const [site, setSite] = useState('All');

  const counts = [
    { label: 'Assigned', value: tasks.filter((t) => t.status === 'Assigned').length },
    { label: 'In progress', value: tasks.filter((t) => t.status === 'In progress').length },
    { label: 'Complete', value: tasks.filter((t) => t.status === 'Complete').length },
  ];

  const shown = workers.filter((w) => site === 'All' || w.site === site);
  const count = (a: Activity) => shown.filter((w) => w.status === a).length;

  return (
    <>
      <div className="stat-grid three">
        {counts.map((c) => (
          <div key={c.label} className="card stat-card">
            <span>{c.label}</span>
            <strong>{c.value}</strong>
          </div>
        ))}
      </div>

      <h2 className="section-title first">Progress by site</h2>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr>
              <th>Site</th><th>Supervisor</th><th>Tasks complete</th><th>Open alerts</th><th>Records received</th>
            </tr>
          </thead>
          <tbody>
            {siteProgress.map((s) => {
              const pct = Math.round((s.completed / s.total) * 100);
              return (
                <tr key={s.site}>
                  <td>
                    <div className="task-title">{s.site} site</div>
                    <div className="task-code">{s.locations} locations</div>
                  </td>
                  <td>{s.supervisor}</td>
                  <td>
                    <div>{s.completed} of {s.total}</div>
                    <div className="bar"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                  </td>
                  <td>
                    {s.openAlerts > 0
                      ? <span className="link-btn">{s.openAlerts} open alerts</span>
                      : <span className="muted">No alerts</span>}
                  </td>
                  <td>{s.recordsReceived}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="worker-head">
        <h2 className="section-title">Worker activity</h2>
        <select className="worker-filter" value={site} onChange={(e) => setSite(e.target.value)}>
          <option value="All">All sites</option>
          {siteProgress.map((s) => (
            <option key={s.site} value={s.site}>{s.site} site</option>
          ))}
        </select>
      </div>
      <p className="muted summary-line">
        {count('Active')} active · {count('Idle')} idle · {count('Offline')} offline
      </p>
      <div className="card">
        <table className="task-table">
          <thead>
            <tr>
              <th>Worker</th><th>Site</th><th>Current task</th><th>Status</th><th>Last sync</th><th>Done today</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((w) => (
              <tr key={w.id}>
                <td className="task-title">{w.name}</td>
                <td>{w.site}</td>
                <td>{w.currentTask ?? <span className="muted">No task</span>}</td>
                <td><span className={`pill act-${w.status.toLowerCase()}`}>{w.status}</span></td>
                <td>{w.lastSync}</td>
                <td>{w.doneToday}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="table-footer">
          {shown.length} workers. Offline workers keep submissions on the device and sync when they are back online.
        </p>
      </div>
      <DevicesPanel />
    </>
  );
}
