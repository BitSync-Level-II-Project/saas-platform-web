import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { NewSupervisor, Supervisor, SupervisorStatus } from './supervisorTypes';
import { siteService } from '../services/siteService';
import type { Site } from '../types';

interface Props {
  supervisors: Supervisor[];
  onRegister: (data: NewSupervisor) => void;
  onSendActivation: (id: string) => void;
}

const emptyForm: NewSupervisor = { name: '', email: '', site: '' };

export function SupervisorsPage({ supervisors, onRegister, onSendActivation }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<SupervisorStatus | 'All'>('All');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<NewSupervisor>(emptyForm);
  const [notice, setNotice] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [isLoadingSites, setIsLoadingSites] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    siteService
      .getSites('', 'Active', 1, 100)
      .then((res) => {
        if (isCancelled) return;
        setSitesError(null);
        setIsLoadingSites(false);
        if (res.items && res.items.length > 0) {
          setSites(res.items);
          setForm((prev) => ({
            ...prev,
            site: prev.site || res.items[0].name,
          }));
        } else {
          setSites([]);
          setForm((prev) => ({ ...prev, site: '' }));
        }
      })
      .catch(() => {
        if (isCancelled) return;
        setSites([]);
        setForm((prev) => ({ ...prev, site: '' }));
        setSitesError('Could not load sites. Ensure the backend API is running.');
        setIsLoadingSites(false);
      });
    return () => {
      isCancelled = true;
    };
  }, []);

  const q = search.toLowerCase();
  const visible = supervisors.filter(
    (s) =>
      (s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) &&
      (status === 'All' || s.status === status)
  );
  const account = supervisors.find((s) => s.id === accountId) ?? null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.site.trim()) return;
    onRegister({ ...form, name: form.name.trim(), email: form.email.trim() });
    setForm({ ...emptyForm, site: sites[0]?.name ?? '' });
    setOpen(false);
  };

  const sendActivation = (s: Supervisor) => {
    onSendActivation(s.id);
    setNotice(`Activation email sent to ${s.email}.`);
  };

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h1 className="page-title">Supervisors</h1>
          <p className="page-sub">Register and manage the Supervisors responsible for your sites.</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>Register Supervisor</button>
      </div>

      {notice && (
        <div className="notice ok-notice">
          {notice}
          <button type="button" className="link-btn" onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}

      <div className="toolbar">
        <input
          className="input search"
          placeholder="Search name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input status-filter"
          value={status}
          onChange={(e) => setStatus(e.target.value as SupervisorStatus | 'All')}
        >
          <option value="All">All statuses</option>
          <option value="Active">Active</option>
          <option value="Pending">Pending</option>
        </select>
        <div className="spacer" />
        <strong>{supervisors.length} Supervisors</strong>
      </div>

      <div className="card">
        <table className="task-table">
          <thead>
            <tr><th>Supervisor</th><th>Site</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="task-title">{s.name}</div>
                  <div className="task-code">{s.email}</div>
                </td>
                <td>
                  {s.site.toLowerCase().endsWith('site')
                    ? s.site
                    : `${s.site} site`}
                </td>
                <td><span className={`pill sup-${s.status.toLowerCase()}`}>{s.status}</span></td>
                <td>
                  {s.status === 'Active' ? (
                    <button type="button" className="link-btn" onClick={() => setAccountId(s.id)}>
                      View account
                    </button>
                  ) : s.activationSent ? (
                    <span className="muted">Activation sent</span>
                  ) : (
                    <button type="button" className="link-btn" onClick={() => sendActivation(s)}>
                      Send activation
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className="table-footer">No supervisors found.</p>}
        <p className="table-footer">{visible.length} records</p>
      </div>

      {account && (
        <div className="modal-backdrop" onClick={() => setAccountId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{account.name}</h2>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setAccountId(null)}>×</button>
            </div>
            <div className="data-list">
              <div className="data-row"><span>Role</span><strong>Supervisor</strong></div>
              <div className="data-row"><span>Work email</span><strong>{account.email}</strong></div>
              <div className="data-row">
                <span>Site</span>
                <strong>
                  {account.site.toLowerCase().endsWith('site')
                    ? account.site
                    : `${account.site} site`}
                </strong>
              </div>
              <div className="data-row"><span>Status</span><strong>{account.status}</strong></div>
            </div>
            <div className="form-actions">
              <button type="button" className="secondary-btn" onClick={() => setAccountId(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <div className="modal-head">
              <h2>Register Supervisor</h2>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>
            <div className="field">
              <label>Full name</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>Work email</label>
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div className="field">
              <label>Site</label>
              <select
                className="input"
                value={form.site}
                onChange={(e) => setForm({ ...form, site: e.target.value })}
                disabled={isLoadingSites || sites.length === 0}
                required
              >
                {isLoadingSites ? (
                  <option value="" disabled>Loading sites…</option>
                ) : sites.length > 0 ? (
                  sites.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name.toLowerCase().endsWith('site')
                        ? s.name
                        : `${s.name} site`}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>No sites available</option>
                )}
              </select>
              {!isLoadingSites && sites.length === 0 && (
                <p style={{ marginTop: '4px', fontSize: '12px', color: '#b42318' }}>
                  {sitesError ?? 'No active sites found. Register a site first.'}
                </p>
              )}
            </div>
            <p className="muted">Register first, then send the activation email.</p>
            <div className="form-actions">
              <button type="button" className="secondary-btn" onClick={() => setOpen(false)}>Cancel</button>
              <button
                type="submit"
                className="primary-btn"
                disabled={isLoadingSites || sites.length === 0 || !form.site.trim()}
              >
                Register
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
