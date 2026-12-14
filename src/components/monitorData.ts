export interface SiteProgress {
  site: string;
  locations: number;
  supervisor: string;
  completed: number;
  total: number;
  openAlerts: number;
  recordsReceived: number;
}

export type Activity = 'Active' | 'Idle' | 'Offline';

export interface WorkerActivity {
  id: string;
  name: string;
  site: string;
  currentTask: string | null;
  status: Activity;
  lastSync: string;
  doneToday: number;
}

// Mock data until the M4-05 aggregate APIs exist.
export const siteProgress: SiteProgress[] = [
  { site: 'Colombo', locations: 4, supervisor: 'Malith Senanayake', completed: 8, total: 12, openAlerts: 2, recordsReceived: 28 },
  { site: 'Kandy', locations: 3, supervisor: 'Dinithi Fernando', completed: 3, total: 8, openAlerts: 0, recordsReceived: 12 },
  { site: 'Galle', locations: 2, supervisor: 'Tharushi Perera', completed: 4, total: 7, openAlerts: 0, recordsReceived: 8 },
];

export const workers: WorkerActivity[] = [
  { id: 'w1', name: 'Kavindu Perera', site: 'Colombo', currentTask: 'Morning equipment check', status: 'Active', lastSync: '2 min ago', doneToday: 3 },
  { id: 'w2', name: 'Nimal Silva', site: 'Colombo', currentTask: 'Loading bay inspection', status: 'Active', lastSync: '5 min ago', doneToday: 2 },
  { id: 'w3', name: 'Sajith Fernando', site: 'Kandy', currentTask: 'Cold room check', status: 'Offline', lastSync: '47 min ago', doneToday: 1 },
  { id: 'w4', name: 'Ruwan Jayasinghe', site: 'Kandy', currentTask: null, status: 'Idle', lastSync: '12 min ago', doneToday: 2 },
  { id: 'w5', name: 'Amali Wijesinghe', site: 'Galle', currentTask: 'Storage aisle check', status: 'Active', lastSync: '1 min ago', doneToday: 4 },
  { id: 'w6', name: 'Chamod Rathnayake', site: 'Galle', currentTask: null, status: 'Idle', lastSync: '20 min ago', doneToday: 3 },
];
