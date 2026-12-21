export type TaskStatus = 'Assigned' | 'In progress' | 'In review' | 'Complete';
export type AssigneeType = 'Worker' | 'Stationed phone';

export interface Task {
  id: string;
  code: string;
  title: string;
  site: string;
  location: string;
  template: string;
  supervisor: string;
  dueDate: string; // YYYY-MM-DD
  instructions: string;
  status: TaskStatus;
  assigneeType: AssigneeType | null; // who completes the task
  assignee: string | null;           // worker name or stationed phone name
}

export type NewTask = Omit<Task, 'id' | 'code' | 'status' | 'assigneeType' | 'assignee'>;

export const STATUSES: TaskStatus[] = ['Assigned', 'In progress', 'In review', 'Complete'];
export const SITES = ['Colombo', 'Gampaha'];
export const LOCATIONS = ['Loading bay', 'Ground floor', 'Storage aisle'];
export const TEMPLATES = ['Equipment inspection', 'Storage check', 'Safety walk', 'Temperature monitoring'];

const isoFromToday = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
};

export const todayIso = () => isoFromToday(0);

export const formatDue = (iso: string) => {
  if (iso === isoFromToday(0)) return 'Today';
  if (iso === isoFromToday(-1)) return 'Yesterday';
  if (iso === isoFromToday(1)) return 'Tomorrow';
  return iso;
};

export const statusClass = (s: TaskStatus) =>
  `pill status-${s.toLowerCase().replace(' ', '-')}`;
