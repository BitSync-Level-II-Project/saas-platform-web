import type {
  AccountAlert,
  ActivityLog,
  Organization,
  User,
  UserViewConfig,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';

export class AuthApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new AuthApiError(
      'Unable to connect to the SiteTrace backend API (http://localhost:3000). Please ensure the backend server is running.',
      0,
    );
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const rawMsg = payload && typeof payload === 'object' ? (payload as { message?: unknown }).message : null;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : typeof rawMsg === 'string' && rawMsg.trim()
        ? rawMsg
        : `Request failed (HTTP ${response.status})`;
    throw new AuthApiError(msg, response.status);
  }

  return payload as T;
}

export interface SessionBootstrapResponse {
  user: User;
  organization: Organization;
  primaryAdmin: User | null;
  members: User[];
  managers: User[];
  supervisors: User[];
  activityLogs: ActivityLog[];
  alerts: AccountAlert[];
}

export interface RegisterOrgResponse {
  workspaceCode: string;
  token: string;
  organization: Organization;
  user: User;
}

export interface LoginResponse {
  token: string;
  user: User;
  organization: Organization;
}

export interface CreateMemberResponse {
  user: User;
  workspaceCode: string;
  activationUrl: string;
  emailSent: boolean;
  emailMessage: string;
}

export interface ResendActivationResponse {
  email: string;
  name: string;
  workspaceCode: string;
  activationUrl: string;
  emailSent: boolean;
  emailMessage: string;
}

export interface TransferOwnershipResponse {
  success: boolean;
  newAdminName: string;
  newAdminEmail: string;
  activationUrl?: string;
  demotedToken?: string;
}

export const authApi = {
  registerOrganization: (body: {
    name: string;
    adminName: string;
    email: string;
    phone?: string;
    password: string;
  }) =>
    apiFetch<RegisterOrgResponse>('/auth/register-organization', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { workspaceCode: string; email: string; password: string }) =>
    apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getMe: (token: string) =>
    apiFetch<SessionBootstrapResponse>('/auth/me', { method: 'GET' }, token),

  activateAccount: (body: {
    workspaceCode: string;
    email: string;
    password: string;
    token?: string;
  }) =>
    apiFetch<LoginResponse>('/auth/activate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  forgotPassword: (body: { workspaceCode: string; email: string; origin?: string }) =>
    apiFetch<{ success: boolean; emailSent: boolean; resetUrl: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  resetPassword: (body: {
    workspaceCode: string;
    email: string;
    token: string;
    password: string;
  }) =>
    apiFetch<{ success: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateOrganization: (
    token: string,
    body: { name?: string; contactEmail?: string; phoneNumber?: string },
  ) =>
    apiFetch<Organization>(
      '/auth/organization',
      { method: 'PATCH', body: JSON.stringify(body) },
      token,
    ),

  updateProfile: (
    token: string,
    body: { name: string; email: string; password?: string },
  ) =>
    apiFetch<User>(
      '/auth/profile',
      { method: 'PATCH', body: JSON.stringify(body) },
      token,
    ),

  updateSelfViewConfig: (token: string, body: Partial<UserViewConfig>) =>
    apiFetch<User>(
      '/auth/me/view-config',
      { method: 'PATCH', body: JSON.stringify(body) },
      token,
    ),

  listMembers: (token: string, role?: string) =>
    apiFetch<User[]>(
      `/auth/members${role ? `?role=${encodeURIComponent(role)}` : ''}`,
      { method: 'GET' },
      token,
    ),

  createMember: (
    token: string,
    body: {
      name: string;
      email: string;
      role?: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
      scope?: string;
      origin?: string;
      viewConfig?: Partial<UserViewConfig>;
    },
  ) =>
    apiFetch<CreateMemberResponse>(
      '/auth/members',
      { method: 'POST', body: JSON.stringify(body) },
      token,
    ),

  updateMemberStatus: (
    token: string,
    memberId: string,
    status: 'ACTIVE' | 'DEACTIVATED' | 'PENDING',
  ) =>
    apiFetch<User>(
      `/auth/members/${memberId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    ),

  updateMemberViewConfig: (
    token: string,
    memberId: string,
    body: {
      scope?: string;
      role?: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
      viewConfig: Partial<UserViewConfig>;
    },
  ) =>
    apiFetch<User>(
      `/auth/members/${memberId}/view-config`,
      { method: 'PATCH', body: JSON.stringify(body) },
      token,
    ),

  resendMemberActivation: (token: string, memberId: string, origin?: string) =>
    apiFetch<ResendActivationResponse>(
      `/auth/members/${memberId}/resend-activation`,
      { method: 'POST', body: JSON.stringify({ origin }) },
      token,
    ),

  transferOwnership: (
    token: string,
    body:
      | { type: 'existing'; userId: string }
      | { type: 'new'; name: string; email: string; origin?: string },
  ) =>
    apiFetch<TransferOwnershipResponse>(
      '/auth/transfer-ownership',
      { method: 'POST', body: JSON.stringify(body) },
      token,
    ),

  resolveAlert: (token: string, alertId: string) =>
    apiFetch<AccountAlert>(
      `/auth/alerts/${alertId}/resolve`,
      { method: 'PATCH' },
      token,
    ),
};
