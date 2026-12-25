import { useState } from 'react';
import { Smartphone, User } from 'lucide-react';
import { formatDue, statusClass } from './taskTypes';
import type { AssigneeType, Task } from './taskTypes';

interface TaskPatch {
  title?: string;
  supervisor?: string;
  dueDate?: string;
  instructions?: string;
}

interface Props {
  task: Task;
  supervisors: string[];
  onBack: () => void;
  onSave: (patch: TaskPatch) => Promise<void>;
  onAssign: (type: AssigneeType, assigneeId: string) => Promise<void>;
  onUnassign: () => Promise<void>;
  onArchive: () => Promise<void>;
}

// Until the API can list workers and phones, the ID is typed in.
const DEMO_WORKER_ID = 'demo-worker-kavindu';

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="readonly">{value || '-'}</div>
    </div>
  );
}

export function TaskDetailsPage({
  task,
  supervisors,
  onBack,
  onSave,
  onAssign,
  onUnassign,
  onArchive,
}: Props) {
  const [choice, setChoice] = useState<AssigneeType | null>(task.assigneeType);
  const [workerId, setWorkerId] = useState(
    task.assigneeType === 'Worker' && task.assignee ? task.assignee : DEMO_WORKER_ID,
  );
  const [phoneId, setPhoneId] = useState(
    task.assigneeType === 'Stationed phone' && task.assignee ? task.assignee : '',
  );
  const [title, setTitle] = useState(task.title);
  const [dueDate, setDueDate] = useState(task.dueDate);
  const [instructions, setInstructions] = useState(task.instructions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The API rejects assignment changes once a task is in review or complete.
  const locked = task.status === 'In review' || task.status === 'Complete';

  const changed =
    title.trim() !== '' &&
    (title !== task.title || dueDate !== task.dueDate || instructions !== task.instructions);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const saveChanges = () =>
    void run(() => onSave({ title: title.trim(), dueDate, instructions }));

  const canSave =
    !busy &&
    !locked &&
    (choice === 'Worker'
      ? workerId.trim() !== ''
      : choice === 'Stationed phone'
        ? phoneId.trim() !== ''
        : false);

  const saveAssignment = () => {
    if (!canSave || !choice) return;
    const id = choice === 'Worker' ? workerId.trim() : phoneId.trim();
    void run(() => onAssign(choice, id));
  };

  const unassign = () =>
    void run(async () => {
      await onUnassign();
      setChoice(null);
    });

  const handleArchive = () => {
    if (window.confirm('Archive this task?')) void run(onArchive);
  };

  const assignedText = task.assignee ? `${task.assignee} (${task.assigneeType})` : 'Not assigned yet';

  return (
    <div className="page">
      <button type="button" className="back-link" onClick={onBack}>&larr; Tasks</button>
      <h1 className="page-title">{task.title}</h1>
      <p className="page-sub">
        {task.code} &middot; <span className={statusClass(task.status)}>{task.status}</span> &middot; Due {formatDue(task.dueDate)}
      </p>

      {error && <div className="notice" role="alert">{error}</div>}

      <div className="card form-card">
        <div className="field">
          <label>Title</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="form-row">
          <ReadOnly label="Site" value={`${task.site} site`} />
          <ReadOnly label="Location" value={task.location} />
        </div>
        <div className="form-row">
          <ReadOnly label="Published template" value={task.template} />
          <ReadOnly label="Status" value={task.status} />
        </div>
        <div className="form-row">
          <div className="field">
            <label>Due date</label>
            <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <ReadOnly label="Completed by" value={assignedText} />
        </div>
        <div className="field">
          <label>Instructions</label>
          <textarea className="input" rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </div>
        <div className="form-actions">
          <button type="button" className="primary-btn" disabled={!changed || busy} onClick={saveChanges}>
            {busy ? 'Saving...' : 'Save changes'}
          </button>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Supervisor (reassign)</label>
            <select
              className="input"
              value={task.supervisor}
              disabled={busy}
              onChange={(e) => void run(() => onSave({ supervisor: e.target.value }))}
            >
              {[...new Set([task.supervisor, ...supervisors])].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      <h2 className="section-title">Who will complete this task?</h2>
      <p className="section-sub">
        {locked
          ? 'Assignment cannot be changed while the task is in review or complete.'
          : 'Choose a worker or a stationed phone and enter its ID.'}
      </p>

      <div className="choice-grid">
        <div
          className={`choice-card ${choice === 'Worker' ? 'selected' : ''} ${locked ? 'disabled' : ''}`}
          onClick={() => !locked && setChoice('Worker')}
        >
          <div className="choice-head">
            <User size={24} />
            <h3>Worker</h3>
          </div>
          <p className="muted">Worker ID (mobile app user)</p>
          <input
            className="input"
            value={workerId}
            disabled={locked}
            onChange={(e) => { setWorkerId(e.target.value); setChoice('Worker'); }}
          />
        </div>

        <div
          className={`choice-card ${choice === 'Stationed phone' ? 'selected' : ''} ${locked ? 'disabled' : ''}`}
          onClick={() => !locked && setChoice('Stationed phone')}
        >
          <div className="choice-head">
            <Smartphone size={24} />
            <h3>Stationed phone</h3>
          </div>
          <p className="muted">Device ID of the phone at {task.site} / {task.location}</p>
          <input
            className="input"
            placeholder="e.g. phone-colombo-01"
            value={phoneId}
            disabled={locked}
            onChange={(e) => { setPhoneId(e.target.value); setChoice('Stationed phone'); }}
          />
        </div>
      </div>

      <div className="form-actions">
        {task.assigneeType && (
          <button type="button" className="secondary-btn" disabled={busy || locked} onClick={unassign}>Unassign</button>
        )}
        <button type="button" className="primary-btn" disabled={!canSave} onClick={saveAssignment}>
          {busy ? 'Saving...' : 'Save assignment'}
        </button>
      </div>

      <div className="form-actions detail-footer">
        <button type="button" className="danger-btn" disabled={busy} onClick={handleArchive}>Archive task</button>
        <button type="button" className="secondary-btn" onClick={onBack}>Done</button>
      </div>
    </div>
  );
}