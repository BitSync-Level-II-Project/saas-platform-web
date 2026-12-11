import { useEffect, useState } from 'react';
import { DevicesPanel } from './DevicesPanel';
import type { Task } from './taskTypes';
import { workers } from './monitorData';
import type { Activity } from './monitorData';
import { siteService } from '../services/siteService';
import type { Site } from '../types';

export function ProgressPanel({ tasks }: { tasks: Task[] }) {
  const [site, setSite] = useState('All');
  const [sites, setSites] = useState<Site[]>([]);
  const [isLoadingSites, setIsLoadingSites] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    siteService
      .getSites('', 'All', 1, 100)
      .then((res) => {
        if (isCancelled) return;
        setSites(res.items ?? []);
        setSitesError(null);
        setIsLoadingSites(false);
      })
      .catch(() => {
        if (isCancelled) return;
        setSites([]);
        setSitesError('Could not load sites. Ensure the backend API is running.');
        setIsLoadingSites(false);
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const counts = [
    { label: 'Assigned', value: tasks.filter((t) => t.status === 'Assigned').length },
    { label: 'In progress', value: tasks.filter((t) => t.status === 'In progress').length },
    { label: 'Complete', value: tasks.filter((t) => t.status === 'Complete').length },
  ];

  const shown = workers.filter(
    (w) => site === 'All' || w.site.toLowerCase() === site.toLowerCase(),
  );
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
            {isLoadingSites ? (
              <tr>
                <td colSpan={5} className="muted">Loading sites…</td>
              </tr>
            ) : sites.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  {sitesError ?? 'No sites registered yet.'}
                </td>
              </tr>
            ) : (
              sites.map((s) => {
                const siteTasks = tasks.filter(
                  (t) => t.site.toLowerCase() === s.name.toLowerCase(),
                );
                const completed = siteTasks.filter((t) => t.status === 'Complete').length;
                const total = siteTasks.length;
                const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

                return (
                  <tr key={s.id}>
                    <td>
                      <div className="task-title">{s.name}</div>
                      <div className="task-code">
                        {s.locations} {s.locations === 1 ? 'location' : 'locations'}
                      </div>
                    </td>
                    <td>{s.supervisor || 'Unassigned'}</td>
                    <td>
                      <div>{completed} of {total}</div>
                      <div className="bar"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                    </td>
                    <td>
                      <span className="muted">No alerts</span>
                    </td>
                    <td>0</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="worker-head">
        <h2 className="section-title">Worker activity</h2>
        <select className="worker-filter" value={site} onChange={(e) => setSite(e.target.value)}>
          <option value="All">All sites</option>
          {sites.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name.toLowerCase().endsWith('site') ? s.name : `${s.name} site`}
            </option>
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
