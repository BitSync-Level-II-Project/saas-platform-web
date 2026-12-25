import { useEffect, useRef, useState } from 'react';
import { isTimedStationTemplate } from './stationPhotoPreset';
import { X } from 'lucide-react';
import type { ApiPublishedTemplate } from '../services/templatesApi';
import { siteService } from '../services/siteService';
import { locationService } from '../services/locationService';
import { taskService, type ApiTask } from '../services/taskService';
import type { Site, Location } from '../types';

interface QuickAssignTemplateModalProps {
  template: ApiPublishedTemplate;
  onClose: () => void;
  onAssigned: (task: ApiTask) => void;
}

const ASSIGN_TARGETS = [
  {
    value: 'worker',
    label: 'Worker phone — Kavindu (demo-worker-kavindu)',
    assigneeType: 'WORKER' as const,
    assigneeId: 'demo-worker-kavindu',
  },
  {
    value: 'stationed',
    label: 'Stationed phone — Receiving 01',
    assigneeType: 'STATIONED_PHONE' as const,
    assigneeId: 'receiving-01',
  },
];

function todayIso(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function QuickAssignTemplateModal({
  template,
  onClose,
  onAssigned,
}: QuickAssignTemplateModalProps) {
  const isTimed = isTimedStationTemplate(
    template.fields,
    template.details.name,
  );
  const [title, setTitle] = useState(template.details.name);
  const [selectedTargetValue, setSelectedTargetValue] = useState(
    isTimed ? 'stationed' : ASSIGN_TARGETS[0].value,
  );
  const [dueDate, setDueDate] = useState(todayIso);
  const [instructions, setInstructions] = useState('');

  const [sites, setSites] = useState<Site[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [isLoadingSites, setIsLoadingSites] = useState(true);

  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [isLoadingLocations, setIsLoadingLocations] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const locationRequestIdRef = useRef(0);

  // Close on Escape when not submitting
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  // Load live active sites and initial site's active locations
  useEffect(() => {
    let isCancelled = false;
    const reqId = ++locationRequestIdRef.current;

    siteService
      .getSites('', 'Active', 1, 100)
      .then(async (res) => {
        if (isCancelled || reqId !== locationRequestIdRef.current) return;
        const activeSites = res.items ?? [];
        setSites(activeSites);
        setIsLoadingSites(false);

        if (activeSites.length === 0) {
          setSelectedSiteId('');
          setLocations([]);
          setSelectedLocationId('');
          setIsLoadingLocations(false);
          return;
        }

        const preferredSite = template.details.site?.trim().toLowerCase();
        const initialSite =
          (preferredSite &&
            activeSites.find(
              (s) => s.name.trim().toLowerCase() === preferredSite,
            )) ||
          activeSites[0];

        setSelectedSiteId(initialSite.id);

        try {
          const locs = await locationService.getLocations(initialSite.id);
          if (isCancelled || reqId !== locationRequestIdRef.current) return;
          const activeLocs = locs.filter((l) => l.status === 'Active');
          setLocations(activeLocs);
          setSelectedLocationId(activeLocs[0]?.id ?? '');
        } catch {
          if (!isCancelled && reqId === locationRequestIdRef.current) {
            setLocations([]);
            setSelectedLocationId('');
          }
        } finally {
          if (!isCancelled && reqId === locationRequestIdRef.current) {
            setIsLoadingLocations(false);
          }
        }
      })
      .catch(() => {
        if (isCancelled || reqId !== locationRequestIdRef.current) return;
        setSites([]);
        setSelectedSiteId('');
        setLocations([]);
        setSelectedLocationId('');
        setErrorMessage('Could not load sites. Ensure the backend API is running.');
        setIsLoadingSites(false);
        setIsLoadingLocations(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [template.details.site]);

  const handleSiteChange = async (nextSiteId: string) => {
    const reqId = ++locationRequestIdRef.current;
    setSelectedSiteId(nextSiteId);
    setSelectedLocationId('');
    setLocations([]);
    setErrorMessage(null);

    if (!nextSiteId) {
      setIsLoadingLocations(false);
      return;
    }

    setIsLoadingLocations(true);
    try {
      const locs = await locationService.getLocations(nextSiteId);
      if (reqId !== locationRequestIdRef.current) return;
      const activeLocs = locs.filter((l) => l.status === 'Active');
      setLocations(activeLocs);
      setSelectedLocationId(activeLocs[0]?.id ?? '');
    } catch {
      if (reqId === locationRequestIdRef.current) {
        setLocations([]);
        setSelectedLocationId('');
      }
    } finally {
      if (reqId === locationRequestIdRef.current) {
        setIsLoadingLocations(false);
      }
    }
  };

  const selectedSite = sites.find((s) => s.id === selectedSiteId);
  const selectedLocation = locations.find((l) => l.id === selectedLocationId);

  const canSubmit =
    !isSubmitting &&
    !isLoadingSites &&
    !isLoadingLocations &&
    title.trim().length > 0 &&
    Boolean(selectedSite) &&
    Boolean(selectedLocation) &&
    Boolean(dueDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !selectedSite || !selectedLocation) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const created = await taskService.createTask({
        title: title.trim(),
        site: selectedSite.name,
        location: selectedLocation.name,
        templateVersionId: template.versionId,
        supervisorId: 'local-demo-manager',
        dueDate,
        instructions: instructions.trim() || undefined,
      });

      const target =
        ASSIGN_TARGETS.find((t) => t.value === selectedTargetValue) ??
        ASSIGN_TARGETS[0];

      const assigned = await taskService.assignTask(created.id, {
        assigneeType: target.assigneeType,
        assigneeId: target.assigneeId,
      });

      onAssigned(assigned);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to assign template.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="site-modal modal-overlay"
      onClick={() => !isSubmitting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-assign-title"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="quick-assign-title" className="modal-title">
              Quick assign template
            </h2>
            <p className="modal-subtitle">
              {template.details.name} · v{template.version}
            </p>
          </div>
          <button
            className="modal-close-btn"
            type="button"
            onClick={() => !isSubmitting && onClose()}
            disabled={isSubmitting}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        {errorMessage && (
          <div role="alert" className="modal-error-banner">
            {errorMessage}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="modal-form">
          <div className="form-group">
            <label className="form-label" htmlFor="qa-title">
              Task title
            </label>
            <input
              id="qa-title"
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="qa-site">
              Site
            </label>
            <select
              id="qa-site"
              className="form-select"
              value={selectedSiteId}
              onChange={(e) => void handleSiteChange(e.target.value)}
              disabled={isSubmitting || isLoadingSites || sites.length === 0}
              required
            >
              {isLoadingSites ? (
                <option value="">Loading sites…</option>
              ) : sites.length === 0 ? (
                <option value="">No sites available</option>
              ) : (
                sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="qa-location">
              Location
            </label>
            <select
              id="qa-location"
              className="form-select"
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
              disabled={
                isSubmitting ||
                isLoadingSites ||
                isLoadingLocations ||
                locations.length === 0
              }
              required
            >
              {isLoadingSites || isLoadingLocations ? (
                <option value="">Loading locations…</option>
              ) : sites.length === 0 ? (
                <option value="">No locations available</option>
              ) : locations.length === 0 ? (
                <option value="">No active locations in this site</option>
              ) : (
                locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="qa-assignee">
              Assign to
            </label>
            <select
              id="qa-assignee"
              className="form-select"
              value={selectedTargetValue}
              onChange={(e) => setSelectedTargetValue(e.target.value)}
              disabled={isSubmitting || isTimed}
              required
            >
              {ASSIGN_TARGETS.map((target) => (
                <option key={target.value} value={target.value}>
                  {target.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="qa-due">
              Due date
            </label>
            <input
              id="qa-due"
              type="date"
              className="form-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="qa-instructions">
              Instructions (optional)
            </label>
            <input
              id="qa-instructions"
              type="text"
              className="form-input"
              placeholder="e.g. Complete check and capture photo"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={!canSubmit}
            >
              {isSubmitting ? 'Assigning…' : 'Assign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
