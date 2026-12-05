export type SupervisorStatus = 'Active' | 'Pending';

export interface Supervisor {
  id: string;
  name: string;
  email: string;
  site: string;
  status: SupervisorStatus;
  activationSent: boolean;
}

export type NewSupervisor = Pick<Supervisor, 'name' | 'email' | 'site'>;

export const initialSupervisors: Supervisor[] = [
  { id: 's1', name: 'Tharushi Perera', email: 'tharushi@nova.example', site: 'Colombo', status: 'Active', activationSent: true },
  { id: 's2', name: 'Malith Senanayake', email: 'malith@nova.example', site: 'Gampaha', status: 'Active', activationSent: true },
];
