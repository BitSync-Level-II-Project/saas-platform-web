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
