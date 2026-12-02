export * from './warehouse';

export type UserRole = 'COMPANY_ADMIN' | 'MANAGER' | 'SUPERVISOR' | 'WORKER';

export type UserStatus = 'Active' | 'Pending' | 'Deactivated';

export type ViewDensity = 'comfortable' | 'compact';

export interface UserViewConfig {
  allowedModules: string[];
  defaultLanding: string;
  density: ViewDensity;
  showKpiCards: boolean;
  showAlertBanner: boolean;
  warehouseAccess: string[];
  customWelcomeNote?: string;
}

export interface User {
  id: string;
  organizationId?: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  scope?: string;
  avatarInitials?: string;
  workspaceCode?: string;
  viewConfig?: UserViewConfig;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface Organization {
  id: string;
  name: string;
  workspaceCode: string;
  contactEmail: string;
  phoneNumber: string;
  createdAt?: string;
}

export interface ActivityLog {
  id: string;
  memberName: string;
  memberRole: string;
  activity: string;
  when: string;
}

export interface AccountAlert {
  id: string;
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  timestamp: string;
  status: 'Open' | 'Resolved';
  resolvedAt?: string | null;
}
