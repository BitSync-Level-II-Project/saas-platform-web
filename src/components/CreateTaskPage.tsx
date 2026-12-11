import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { TEMPLATES, todayIso } from './taskTypes';
import type { NewTask } from './taskTypes';
import { siteService } from '../services/siteService';
import { locationService } from '../services/locationService';
import type { Site, Location } from '../types';

interface Props {
  supervisors: string[];
  onBack: () => void;
  onCreate: (data: NewTask) => void;
}

export function CreateTaskPage({ supervisors, onBack, onCreate }: Props) {
  // Live sites & locations from PostgreSQL database
  const [sites, setSites] = useState<Site[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoadingSites, setIsLoadingSites] = useState(true);
  const [isLoadingLocations, setIsLoadingLocations] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);

  // Request ID ref to ignore responses from older site selections
  const requestIdRef = useRef(0);

  const [form, setForm] = useState<NewTask>({
    title: '',
    site: '',
    location: '',
    template: TEMPLATES[0],
    supervisor: supervisors[0] ?? '',
    dueDate: todayIso(),
    instructions: '',
  });

  // 1. Fetch live sites & initial locations on mount
  useEffect(() => {
    let isCancelled = false;
    const currentRequestId = ++requestIdRef.current;

    siteService
      .getSites('', 'Active', 1, 100)
      .then(async (res) => {
        if (isCancelled || currentRequestId !== requestIdRef.current) return;
        setSitesError(null);
        setIsLoadingSites(false);

        if (res.items && res.items.length > 0) {
          setSites(res.items);
          const firstSite = res.items[0];

          setForm((prev) => ({
            ...prev,
            site: firstSite.name,
            location: '',
          }));

          // Fetch locations for the first site
          try {
            const locs = await locationService.getLocations(firstSite.id);
            if (isCancelled || currentRequestId !== requestIdRef.current) return;
            const activeLocs = locs.filter((l) => l.status === 'Active');
            setLocations(activeLocs);
            setForm((prev) => ({
              ...prev,
              location: activeLocs.length > 0 ? activeLocs[0].name : '',
            }));
          } catch {
            if (!isCancelled && currentRequestId === requestIdRef.current) {
              setLocations([]);
              setForm((prev) => ({ ...prev, location: '' }));
            }
          } finally {
            if (!isCancelled && currentRequestId === requestIdRef.current) {
              setIsLoadingLocations(false);
            }
          }
        } else {
          setSites([]);
          setLocations([]);
          setForm((prev) => ({ ...prev, site: '', location: '' }));
          setIsLoadingLocations(false);
        }
      })
      .catch(() => {
        if (!isCancelled && currentRequestId === requestIdRef.current) {
          setSites([]);
          setLocations([]);
          setForm((prev) => ({ ...prev, site: '', location: '' }));
          setSitesError('Could not load sites. Ensure the backend API is running.');
          setIsLoadingSites(false);
          setIsLoadingLocations(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const set = <K extends keyof NewTask>(key: K, value: NewTask[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // 2. Dynamically fetch locations when user selects a different site
  const handleSiteChange = async (siteName: string) => {
    const currentRequestId = ++requestIdRef.current;

    // Immediately clear the location as soon as site changes
    setForm((prev) => ({
      ...prev,
      site: siteName,
      location: '',
    }));
    setLocations([]);

    const selectedSite = sites.find(
      (s) => s.name.toLowerCase() === siteName.toLowerCase(),
    );

    if (!selectedSite) {
      setIsLoadingLocations(false);
      return;
    }

    setIsLoadingLocations(true);

    try {
      const locs = await locationService.getLocations(selectedSite.id);

      // Ignore responses from older site selections
      if (currentRequestId !== requestIdRef.current) {
        return;
      }

      const activeLocs = locs.filter((l) => l.status === 'Active');
      setLocations(activeLocs);
      setForm((prev) => ({
        ...prev,
        location: activeLocs.length > 0 ? activeLocs[0].name : '',
      }));
    } catch {
      if (currentRequestId === requestIdRef.current) {
        setLocations([]);
        setForm((prev) => ({ ...prev, location: '' }));
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setIsLoadingLocations(false);
      }
    }
  };

  const canSubmit =
    form.title.trim().length > 0 &&
    form.site.trim().length > 0 &&
    form.location.trim().length > 0 &&
    !isLoadingSites &&
    !isLoadingLocations;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreate({ ...form, title: form.title.trim() });
  };

  return (
    <div className="page">
      <button type="button" className="back-link" onClick={onBack}>← Tasks</button>
      <h1 className="page-title">Create task</h1>
      <p className="page-sub">Assign a clear task to a Supervisor.</p>

      <form className="card form-card" onSubmit={submit}>
        <div className="field">
          <label>Task title</label>
          <input
            className="input"
            placeholder="e.g. Morning equipment check"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label>Site</label>
            <select
              className="input"
              value={form.site}
              onChange={(e) => void handleSiteChange(e.target.value)}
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
          <div className="field">
            <label>Location</label>
            <select
              className="input"
              value={form.location}
              onChange={(e) => set('location', e.target.value)}
              disabled={isLoadingSites || isLoadingLocations || sites.length === 0 || locations.length === 0}
              required
            >
              {isLoadingSites || isLoadingLocations ? (
                <option value="" disabled>Loading locations…</option>
              ) : sites.length === 0 ? (
                <option value="" disabled>No locations available</option>
              ) : locations.length > 0 ? (
                locations.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name}
                  </option>
                ))
              ) : (
                <option value="" disabled>No locations in this site</option>
              )}
            </select>
            {!isLoadingSites && !isLoadingLocations && sites.length > 0 && locations.length === 0 && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#b42318' }}>
                This site has no active locations. Please add a location before creating tasks.
              </p>
            )}
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Published template</label>
            <select className="input" value={form.template} onChange={(e) => set('template', e.target.value)}>
              {TEMPLATES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Supervisor</label>
            <select className="input" value={form.supervisor} onChange={(e) => set('supervisor', e.target.value)}>
              {supervisors.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Due date</label>
            <input type="date" className="input" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
          </div>
          <div className="field">
            <label>Instructions</label>
            <input
              className="input"
              placeholder="e.g. Read display and attach a clear photo."
              value={form.instructions}
              onChange={(e) => set('instructions', e.target.value)}
            />
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onBack}>Cancel</button>
          <button
            type="submit"
            className="primary-btn"
            disabled={!canSubmit}
            title={!canSubmit ? 'Select a valid location and enter a task title' : undefined}
          >
            {isLoadingLocations ? 'Loading locations…' : 'Create task'}
          </button>
        </div>
      </form>
    </div>
  );
}
