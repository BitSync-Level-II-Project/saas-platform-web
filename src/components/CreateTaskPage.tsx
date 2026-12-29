import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { todayIso } from './taskTypes';
import { siteService } from '../services/siteService';
import { locationService } from '../services/locationService';
import { listTemplates } from '../services/templatesApi';
import type { ApiTemplateSummary } from '../services/templatesApi';
import type { Site, Location } from '../types';

export interface CreateTaskFormData {
  title: string;
  site: string;
  location: string;
  templateId: string;
  supervisor: string;
  dueDate: string;
  instructions: string;
}

interface Props {
  supervisors: string[];
  onBack: () => void;
  onCreate: (data: CreateTaskFormData) => Promise<void>;
}

export function CreateTaskPage({ supervisors, onBack, onCreate }: Props) {
  // Live sites & locations from PostgreSQL database
  const [sites, setSites] = useState<Site[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoadingSites, setIsLoadingSites] = useState(true);
  const [isLoadingLocations, setIsLoadingLocations] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);

  // Published templates
  const [templates, setTemplates] = useState<ApiTemplateSummary[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Request ID ref to ignore responses from older site selections
  const requestIdRef = useRef(0);

  const [form, setForm] = useState<CreateTaskFormData>({
    title: '',
    site: '',
    location: '',
    templateId: '',
    supervisor: supervisors[0] ?? 'local-demo-manager',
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

  // 2. Fetch every published template
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const all: ApiTemplateSummary[] = [];
        let page = 1;
        let hasMore = true;
        while (hasMore && page <= 20) {
          const res = await listTemplates(
            { page, limit: 50, status: 'published' },
            controller.signal,
          );
          all.push(...res.items);
          hasMore = res.hasMore;
          page += 1;
        }
        if (controller.signal.aborted) return;
        setTemplates(all);
        setForm((prev) => ({ ...prev, templateId: prev.templateId || all[0]?.id || '' }));
        setTemplatesError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        setTemplatesError(
          err instanceof Error ? err.message : 'Could not load published templates.',
        );
      } finally {
        if (!controller.signal.aborted) setIsLoadingTemplates(false);
      }
    };
    void load();
    return () => controller.abort();
  }, []);

  const set = <K extends keyof CreateTaskFormData>(key: K, value: CreateTaskFormData[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // 3. Dynamically fetch locations when user selects a different site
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
    form.templateId.length > 0 &&
    form.supervisor.trim().length > 0 &&
    form.dueDate.length > 0 &&
    !isLoadingSites &&
    !isLoadingLocations &&
    !isLoadingTemplates &&
    !isSubmitting;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await onCreate({
        ...form,
        title: form.title.trim(),
        supervisor: form.supervisor.trim(),
        instructions: form.instructions.trim(),
      });
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Could not create the task.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page">
      <button type="button" className="back-link" onClick={onBack}>&larr; Tasks</button>
      <h1 className="page-title">Create task</h1>
      <p className="page-sub">Assign a clear task to a Supervisor.</p>

      <form className="card form-card" onSubmit={(e) => void submit(e)}>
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
                <option value="" disabled>Loading sites...</option>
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
                <option value="" disabled>Loading locations...</option>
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
            <select
              className="input"
              value={form.templateId}
              onChange={(e) => set('templateId', e.target.value)}
              disabled={isLoadingTemplates || templates.length === 0}
              required
            >
              {isLoadingTemplates ? (
                <option value="" disabled>Loading templates...</option>
              ) : templates.length > 0 ? (
                templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.details.name} (v{t.version ?? 1})
                  </option>
                ))
              ) : (
                <option value="" disabled>No published templates</option>
              )}
            </select>
            {!isLoadingTemplates && templates.length === 0 && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#b42318' }}>
                {templatesError ?? 'Publish a template first, then create a task.'}
              </p>
            )}
          </div>
          <div className="field">
            <label>Supervisor</label>
            <input
              className="input"
              list="supervisor-options"
              value={form.supervisor}
              onChange={(e) => set('supervisor', e.target.value)}
              required
            />
            <datalist id="supervisor-options">
              {supervisors.map((s) => <option key={s} value={s} />)}
            </datalist>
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

        {submitError && <div className="notice" role="alert">{submitError}</div>}

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onBack} disabled={isSubmitting}>Cancel</button>
          <button
            type="submit"
            className="primary-btn"
            disabled={!canSubmit}
            title={!canSubmit ? 'Fill in the title, site, location and template' : undefined}
          >
            {isSubmitting ? 'Creating...' : isLoadingLocations ? 'Loading locations...' : 'Create task'}
          </button>
        </div>
      </form>
    </div>
  );
}