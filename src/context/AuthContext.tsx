import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, AuthApiError } from '../services/authApi';
import type {
  AccountAlert,
  ActivityLog,
  Organization,
  User,
  UserRole,
  UserViewConfig,
} from '../types';

const SESSION_TOKEN_KEY = 'bitsync_session_token';

interface AuthContextType {
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  user: User | null;
  primaryAdmin: User | null;
  organization: Organization | null;
  token: string | null;
  members: User[];
  managers: User[];
  supervisors: User[];
  activityLogs: ActivityLog[];
  alerts: AccountAlert[];
  refreshSession: () => Promise<void>;
  login: (
    workspaceCode: string,
    email: string,
    password: string,
  ) => Promise<{ success: boolean; role?: UserRole; error?: string }>;
  logout: () => void;
  registerOrganization: (orgData: {
    name: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ success: boolean; workspaceCode?: string; error?: string }>;
  updateOrganization: (
    updated: Partial<Organization>,
  ) => Promise<{ success: boolean; error?: string }>;
  updateAdminProfile: (data: {
    name: string;
    email: string;
    password?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  transferOwnership: (
    payload:
      | { type: 'existing'; userId: string }
      | { type: 'new'; name: string; email: string },
  ) => Promise<{
    success: boolean;
    error?: string;
    activationUrl?: string;
    newAdminName?: string;
    newAdminEmail?: string;
  }>;
  addMember: (payload: {
    name: string;
    email: string;
    role: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
    scope?: string;
    viewConfig?: Partial<UserViewConfig>;
  }) => Promise<{
    success: boolean;
    id?: string;
    email?: string;
    name?: string;
    workspaceCode?: string;
    activationUrl?: string;
    emailSent?: boolean;
    emailMessage?: string;
    error?: string;
  }>;
  addManager: (
    name: string,
    email: string,
    options?: { scope?: string; viewConfig?: Partial<UserViewConfig> },
  ) => Promise<{
    success: boolean;
    id?: string;
    email?: string;
    name?: string;
    workspaceCode?: string;
    activationUrl?: string;
    emailSent?: boolean;
    emailMessage?: string;
    error?: string;
  }>;
  resendActivation: (id: string) => Promise<{
    success: boolean;
    email?: string;
    name?: string;
    workspaceCode?: string;
    activationUrl?: string;
    emailSent?: boolean;
    emailMessage?: string;
    error?: string;
  }>;
  activateAccount: (
    workspaceCode: string,
    email: string,
    newPassword: string,
    activationToken?: string,
  ) => Promise<{ success: boolean; role?: UserRole; error?: string }>;
  activateManagerDirectly: (id: string) => Promise<{ success: boolean; error?: string }>;
  toggleManagerStatus: (id: string) => Promise<{ success: boolean; error?: string }>;
  updateMemberViewConfig: (
    memberId: string,
    payload: {
      scope?: string;
      role?: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
      viewConfig: Partial<UserViewConfig>;
    },
  ) => Promise<{ success: boolean; error?: string }>;
  updateMyViewConfig: (
    viewConfig: Partial<UserViewConfig>,
  ) => Promise<{ success: boolean; error?: string }>;
  resolveAlert: (id: string) => Promise<{ success: boolean; error?: string }>;
  requestPasswordReset: (
    workspaceCode: string,
    email: string,
  ) => Promise<{ success: boolean; resetUrl?: string; emailSent?: boolean; error?: string }>;
  resetPassword: (
    workspaceCode: string,
    email: string,
    resetToken: string,
    newPassword: string,
  ) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof AuthApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    // Clean up legacy dummy localStorage keys if present
    localStorage.removeItem('bitsync_organizations');
    localStorage.removeItem('bitsync_current_org');
    localStorage.removeItem('bitsync_users');
    localStorage.removeItem('bitsync_logs');
    localStorage.removeItem('bitsync_session_user');
    return localStorage.getItem(SESSION_TOKEN_KEY);
  });

  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(!!localStorage.getItem(SESSION_TOKEN_KEY));
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [primaryAdmin, setPrimaryAdmin] = useState<User | null>(null);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [managers, setManagers] = useState<User[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [alerts, setAlerts] = useState<AccountAlert[]>([]);

  const clearSessionState = useCallback(() => {
    setToken(null);
    setCurrentUser(null);
    setPrimaryAdmin(null);
    setCurrentOrg(null);
    setMembers([]);
    setManagers([]);
    setSupervisors([]);
    setActivityLogs([]);
    setAlerts([]);
    localStorage.removeItem(SESSION_TOKEN_KEY);
  }, []);

  const hydrateFromToken = useCallback(
    async (activeToken: string) => {
      try {
        const data = await authApi.getMe(activeToken);
        setCurrentUser(data.user);
        setCurrentOrg(data.organization);
        setPrimaryAdmin(data.primaryAdmin);
        setMembers(data.members);
        setManagers(data.managers);
        setSupervisors(data.supervisors);
        setActivityLogs(data.activityLogs);
        setAlerts(data.alerts);
      } catch (err) {
        if (err instanceof AuthApiError && (err.status === 401 || err.status === 403)) {
          clearSessionState();
        }
        throw err;
      }
    },
    [clearSessionState],
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!token) {
        if (active) setIsBootstrapping(false);
        return;
      }
      if (active) setIsBootstrapping(true);
      try {
        await hydrateFromToken(token);
      } catch {
        // Invalid/expired token already cleared
      } finally {
        if (active) setIsBootstrapping(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [token, hydrateFromToken]);

  const refreshSession = useCallback(async () => {
    if (!token) return;
    await hydrateFromToken(token);
  }, [token, hydrateFromToken]);

  const login = async (
    workspaceCode: string,
    email: string,
    password: string,
  ): Promise<{ success: boolean; role?: UserRole; error?: string }> => {
    try {
      const res = await authApi.login({
        workspaceCode: workspaceCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        password,
      });
      localStorage.setItem(SESSION_TOKEN_KEY, res.token);
      setToken(res.token);
      setCurrentUser(res.user);
      setCurrentOrg(res.organization);
      await hydrateFromToken(res.token);
      return { success: true, role: res.user.role };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Invalid credentials.') };
    }
  };

  const logout = () => {
    clearSessionState();
  };

  const registerOrganization = async (orgData: {
    name: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
  }) => {
    try {
      const res = await authApi.registerOrganization({
        name: orgData.name.trim(),
        adminName: orgData.adminName.trim(),
        email: orgData.email.trim().toLowerCase(),
        phone: orgData.phone.trim(),
        password: orgData.password,
      });
      return { success: true, workspaceCode: res.workspaceCode };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to create organization.') };
    }
  };

  const updateOrganization = async (updated: Partial<Organization>) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const nextOrg = await authApi.updateOrganization(token, {
        name: updated.name,
        contactEmail: updated.contactEmail,
        phoneNumber: updated.phoneNumber,
      });
      setCurrentOrg(nextOrg);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to update organization.') };
    }
  };

  const updateAdminProfile = async (data: {
    name: string;
    email: string;
    password?: string;
  }) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const nextUser = await authApi.updateProfile(token, data);
      setCurrentUser(nextUser);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to update profile.') };
    }
  };

  const transferOwnership = async (
    payload:
      | { type: 'existing'; userId: string }
      | { type: 'new'; name: string; email: string },
  ) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const res = await authApi.transferOwnership(
        token,
        payload.type === 'existing' ? payload : { ...payload, origin },
      );

      if (res.demotedToken) {
        localStorage.setItem(SESSION_TOKEN_KEY, res.demotedToken);
        setToken(res.demotedToken);
        await hydrateFromToken(res.demotedToken);
      } else {
        await hydrateFromToken(token);
      }

      return {
        success: true,
        newAdminName: res.newAdminName,
        newAdminEmail: res.newAdminEmail,
        activationUrl: res.activationUrl,
      };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to transfer ownership.') };
    }
  };

  const addMember = async (payload: {
    name: string;
    email: string;
    role: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
    scope?: string;
    viewConfig?: Partial<UserViewConfig>;
  }) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const res = await authApi.createMember(token, {
        ...payload,
        origin,
      });
      await hydrateFromToken(token);
      return {
        success: true,
        id: res.user.id,
        name: res.user.name,
        email: res.user.email,
        workspaceCode: res.workspaceCode,
        activationUrl: res.activationUrl,
        emailSent: res.emailSent,
        emailMessage: res.emailMessage,
      };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to register member.') };
    }
  };

  const addManager = async (
    name: string,
    email: string,
    options?: { scope?: string; viewConfig?: Partial<UserViewConfig> },
  ) => {
    return addMember({
      name,
      email,
      role: 'MANAGER',
      scope: options?.scope,
      viewConfig: options?.viewConfig,
    });
  };

  const resendActivation = async (id: string) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const res = await authApi.resendMemberActivation(token, id, origin);
      await hydrateFromToken(token);
      return {
        success: true,
        email: res.email,
        name: res.name,
        workspaceCode: res.workspaceCode,
        activationUrl: res.activationUrl,
        emailSent: res.emailSent,
        emailMessage: res.emailMessage,
      };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to resend activation.') };
    }
  };

  const activateAccount = async (
    workspaceCode: string,
    email: string,
    newPassword: string,
    activationToken?: string,
  ) => {
    try {
      const res = await authApi.activateAccount({
        workspaceCode: workspaceCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        password: newPassword,
        ...(activationToken ? { token: activationToken } : {}),
      });
      localStorage.setItem(SESSION_TOKEN_KEY, res.token);
      setToken(res.token);
      setCurrentUser(res.user);
      setCurrentOrg(res.organization);
      await hydrateFromToken(res.token);
      return { success: true, role: res.user.role };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to activate account.') };
    }
  };

  const activateManagerDirectly = async (id: string) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      await authApi.updateMemberStatus(token, id, 'ACTIVE');
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to activate member.') };
    }
  };

  const toggleManagerStatus = async (id: string) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    const target = members.find((m) => m.id === id);
    if (!target) return { success: false, error: 'Member not found.' };
    const nextStatus = target.status === 'Active' ? 'DEACTIVATED' : 'ACTIVE';
    try {
      await authApi.updateMemberStatus(token, id, nextStatus);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to update status.') };
    }
  };

  const updateMemberViewConfig = async (
    memberId: string,
    payload: {
      scope?: string;
      role?: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
      viewConfig: Partial<UserViewConfig>;
    },
  ) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      await authApi.updateMemberViewConfig(token, memberId, payload);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to update user view.') };
    }
  };

  const updateMyViewConfig = async (viewConfig: Partial<UserViewConfig>) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      const updatedUser = await authApi.updateSelfViewConfig(token, viewConfig);
      setCurrentUser(updatedUser);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to save view preferences.') };
    }
  };

  const resolveAlert = async (id: string) => {
    if (!token) return { success: false, error: 'Not authenticated.' };
    try {
      await authApi.resolveAlert(token, id);
      await hydrateFromToken(token);
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to resolve alert.') };
    }
  };

  const requestPasswordReset = async (workspaceCode: string, email: string) => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const res = await authApi.forgotPassword({
        workspaceCode: workspaceCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        origin,
      });
      return { success: true, resetUrl: res.resetUrl, emailSent: res.emailSent };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to request password reset.') };
    }
  };

  const resetPassword = async (
    workspaceCode: string,
    email: string,
    resetToken: string,
    newPassword: string,
  ) => {
    try {
      await authApi.resetPassword({
        workspaceCode: workspaceCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        token: resetToken,
        password: newPassword,
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Failed to reset password.') };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!currentUser && !!token,
        isBootstrapping,
        user: currentUser,
        primaryAdmin,
        organization: currentOrg,
        token,
        members,
        managers,
        supervisors,
        activityLogs,
        alerts,
        refreshSession,
        login,
        logout,
        registerOrganization,
        updateOrganization,
        updateAdminProfile,
        transferOwnership,
        addMember,
        addManager,
        resendActivation,
        activateAccount,
        activateManagerDirectly,
        toggleManagerStatus,
        updateMemberViewConfig,
        updateMyViewConfig,
        resolveAlert,
        requestPasswordReset,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
