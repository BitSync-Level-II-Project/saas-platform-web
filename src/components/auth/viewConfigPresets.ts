import type { UserViewConfig } from '../../types';

export interface ModuleOption {
  key: string;
  label: string;
  description: string;
}

export const ADMIN_MODULE_OPTIONS: ModuleOption[] = [
  { key: 'overview', label: 'Overview', description: 'Organization metrics and recent account activity' },
  { key: 'managers', label: 'Managers & Access', description: 'Register team members and customize user views' },
  { key: 'organization', label: 'Organization', description: 'Company profile, workspace code, and ownership transfer' },
  { key: 'alerts', label: 'Account Alerts', description: 'Activation and access control notifications' },
];

export const OPERATIONS_MODULE_OPTIONS: ModuleOption[] = [
  { key: 'overview', label: 'Operations Overview', description: 'Live site summary, KPI cards, and site work status' },
  { key: 'supervisors', label: 'Supervisors', description: 'Register and manage site supervisors' },
  { key: 'sites', label: 'Sites', description: 'Manage sites and physical locations' },
  { key: 'templates', label: 'Templates', description: 'Build and publish field inspection templates' },
  { key: 'tasks', label: 'Tasks', description: 'Create, assign, and review field tasks' },
  { key: 'collected', label: 'Collected Data', description: 'Review submitted inspection data and export CSV' },
  { key: 'alerts', label: 'Alerts', description: 'Operational alerts and automation rules' },
  { key: 'audit', label: 'Audit Log', description: 'Immutable system audit trail' },
];

export const VIEW_PRESETS: {
  id: string;
  label: string;
  role: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
  scope: string;
  config: Partial<UserViewConfig>;
}[] = [
  {
    id: 'full-manager',
    label: 'Full Operations Manager',
    role: 'MANAGER',
    scope: 'Organization-wide',
    config: {
      allowedModules: ['overview', 'supervisors', 'sites', 'templates', 'tasks', 'collected', 'alerts', 'audit'],
      defaultLanding: 'overview',
      density: 'comfortable',
      showKpiCards: true,
      showAlertBanner: true,
    },
  },
  {
    id: 'warehouse-lead',
    label: 'Site Operations Lead',
    role: 'MANAGER',
    scope: 'Site operations',
    config: {
      allowedModules: ['overview', 'sites', 'supervisors', 'tasks', 'alerts'],
      defaultLanding: 'sites',
      density: 'comfortable',
      showKpiCards: true,
      showAlertBanner: true,
    },
  },
  {
    id: 'qa-templates',
    label: 'QA & Templates Specialist',
    role: 'MANAGER',
    scope: 'Quality & Data Review',
    config: {
      allowedModules: ['overview', 'templates', 'collected', 'audit'],
      defaultLanding: 'templates',
      density: 'comfortable',
      showKpiCards: true,
      showAlertBanner: false,
    },
  },
  {
    id: 'field-supervisor',
    label: 'Site Supervisor',
    role: 'SUPERVISOR',
    scope: 'Assigned Site',
    config: {
      allowedModules: ['overview', 'sites', 'tasks', 'collected', 'alerts'],
      defaultLanding: 'tasks',
      density: 'compact',
      showKpiCards: true,
      showAlertBanner: true,
    },
  },
];
