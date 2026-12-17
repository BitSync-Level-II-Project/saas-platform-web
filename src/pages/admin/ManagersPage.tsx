import React, { useState } from 'react';
import { Search, Plus, X, CheckCircle2, Sliders, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ActivationModal } from '../../components/auth/ActivationModal';
import { ViewConfigModal } from '../../components/auth/ViewConfigModal';
import { VIEW_PRESETS } from '../../components/auth/viewConfigPresets';
import type { User, UserStatus } from '../../types';

export const ManagersPage: React.FC = () => {
  const {
    members,
    addMember,
    resendActivation,
    activateManagerDirectly,
    toggleManagerStatus,
    updateMemberViewConfig,
    organization,
  } = useAuth();

  const teamMembers = members.filter((m) => m.role !== 'COMPANY_ADMIN');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New member modal inputs
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [presetId, setPresetId] = useState(VIEW_PRESETS[0].id);
  const [scope, setScope] = useState(VIEW_PRESETS[0].scope);

  // Per-user view customization modal target
  const [customizingMember, setCustomizingMember] = useState<User | null>(null);

  // Activation modal state for dispatched links
  const [activationModal, setActivationModal] = useState<{
    isOpen: boolean;
    managerName: string;
    email: string;
    workspaceCode: string;
    activationUrl: string;
    emailSent?: boolean;
    emailMessage?: string;
    id?: string;
  }>({
    isOpen: false,
    managerName: '',
    email: '',
    workspaceCode: '',
    activationUrl: '',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Filter logic
  const filtered = teamMembers.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.scope || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === 'ALL' || m.status.toUpperCase() === statusFilter.toUpperCase();
    const matchesRole = roleFilter === 'ALL' || m.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  const selectedPreset = VIEW_PRESETS.find((p) => p.id === presetId) ?? VIEW_PRESETS[0];

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !email.trim()) return;

    setIsSubmitting(true);
    const res = await addMember({
      name: name.trim(),
      email: email.trim(),
      role: selectedPreset.role,
      scope: scope.trim() || selectedPreset.scope,
      viewConfig: selectedPreset.config,
    });
    setIsSubmitting(false);

    if (!res.success || !res.activationUrl) {
      setFormError(res.error || 'Failed to register member.');
      return;
    }

    setName('');
    setEmail('');
    setPresetId(VIEW_PRESETS[0].id);
    setScope(VIEW_PRESETS[0].scope);
    setIsModalOpen(false);

    setActivationModal({
      isOpen: true,
      managerName: res.name || '',
      email: res.email || '',
      workspaceCode: res.workspaceCode || organization?.workspaceCode || '',
      activationUrl: res.activationUrl,
      emailSent: res.emailSent,
      emailMessage: res.emailMessage,
      id: res.id,
    });
  };

  const handleResend = async (id: string) => {
    const res = await resendActivation(id);
    if (res.success && res.activationUrl) {
      setActivationModal({
        isOpen: true,
        managerName: res.name || '',
        email: res.email || '',
        workspaceCode: res.workspaceCode || organization?.workspaceCode || '',
        activationUrl: res.activationUrl,
        emailSent: res.emailSent,
        emailMessage: res.emailMessage,
        id,
      });
    } else if (res.error) {
      showToast(res.error);
    }
  };

  const handleInstantActivate = async (id: string, mgrName: string) => {
    const res = await activateManagerDirectly(id);
    if (res.success) {
      showToast(`Account for ${mgrName} activated in database!`);
    } else if (res.error) {
      showToast(res.error);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: UserStatus, mgrName: string) => {
    const res = await toggleManagerStatus(id);
    if (res.success) {
      showToast(
        `${mgrName} is now ${currentStatus === 'Active' ? 'Deactivated' : 'Active'}.`,
      );
    }
  };

  const getStatusBadge = (status: UserStatus) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#e8f8f0] text-[#128a50] border border-[#b2e5cb]">
            Active
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#fff8e6] text-[#b37400] border border-[#fde199]">
            Pending
          </span>
        );
      case 'Deactivated':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            Deactivated
          </span>
        );
    }
  };

  const formatRoleBadge = (role: User['role']) => {
    const map: Record<User['role'], string> = {
      COMPANY_ADMIN: 'Company Admin',
      MANAGER: 'Manager',
      SUPERVISOR: 'Supervisor',
      WORKER: 'Worker',
    };
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
        {map[role]}
      </span>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-xs z-50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Managers &amp; User Access
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Register team members and customize each user&apos;s workspace modules and view preferences.
        </p>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-1 max-w-2xl gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, or scope"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6] bg-white"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
          >
            <option value="ALL">All roles</option>
            <option value="MANAGER">Manager</option>
            <option value="SUPERVISOR">Supervisor</option>
            <option value="WORKER">Worker</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
          >
            <option value="ALL">All statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Deactivated">Deactivated</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="bg-[#5542f6] hover:bg-[#4834e0] text-white font-medium px-5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Register Member
        </button>
      </div>

      {/* Members Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-[#fafafa]">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Member
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Role &amp; Scope
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Customized View
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((mgr) => {
                const modCount = mgr.viewConfig?.allowedModules?.length ?? 8;
                const landing = mgr.viewConfig?.defaultLanding ?? 'overview';
                return (
                  <tr key={mgr.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-semibold text-slate-900 text-sm">{mgr.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{mgr.email}</p>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1 items-start">
                        {formatRoleBadge(mgr.role)}
                        <span className="text-xs text-slate-500">{mgr.scope || 'Organization-wide'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-[#5542f6]">{modCount} modules</span>
                        <span className="text-slate-400"> · lands on </span>
                        <span className="capitalize font-medium text-slate-800">{landing}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomizingMember(mgr)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#5542f6] bg-[#f5f3ff] hover:bg-[#ede9fe] px-2.5 py-1 rounded-lg border border-purple-200/80 transition-colors cursor-pointer"
                      >
                        <Sliders className="w-3 h-3" />
                        Customize View
                      </button>
                    </td>
                    <td className="py-4 px-6">{getStatusBadge(mgr.status)}</td>
                    <td className="py-4 px-6 text-right">
                      {mgr.status === 'Pending' ? (
                        <div className="flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleInstantActivate(mgr.id, mgr.name)}
                            className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                          >
                            Activate Now
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResend(mgr.id)}
                            className="text-xs font-medium text-[#5542f6] hover:underline cursor-pointer"
                          >
                            Resend Email
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(mgr.id, mgr.status, mgr.name)}
                          className="text-xs font-medium text-[#5542f6] hover:underline cursor-pointer"
                        >
                          {mgr.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 text-sm">
                    {teamMembers.length === 0
                      ? 'No team members registered in this organization yet. Click "Register Member" to add one.'
                      : 'No members found matching your search or filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="py-3 px-6 border-t border-slate-100 bg-[#fafafa] text-xs text-slate-400">
          {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
        </div>
      </div>

      {/* Register Member Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Register Team Member</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saved to {organization?.name} ({organization?.workspaceCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wide">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wide">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter work email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wide">
                  Role &amp; Tailored View Preset
                </label>
                <select
                  value={presetId}
                  onChange={(e) => {
                    const next = VIEW_PRESETS.find((p) => p.id === e.target.value);
                    setPresetId(e.target.value);
                    if (next) setScope(next.scope);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                >
                  {VIEW_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.config.allowedModules?.length} modules)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  You can fine-tune individual modules anytime using &quot;Customize View&quot;.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wide">
                  Scope
                </label>
                <input
                  type="text"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  placeholder="e.g. Organization-wide or Gampaha Warehouse"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#5542f6] hover:bg-[#4834e0] text-white rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Register & Send Activation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-User View Customization Modal */}
      <ViewConfigModal
        isOpen={!!customizingMember}
        onClose={() => setCustomizingMember(null)}
        targetUser={customizingMember}
        mode="admin-manage"
        onSave={async (payload) => {
          if (!customizingMember) return { success: false, error: 'No member selected.' };
          const res = await updateMemberViewConfig(customizingMember.id, payload);
          if (res.success) {
            showToast(`Custom view saved for ${customizingMember.name}!`);
          }
          return res;
        }}
      />

      {/* Activation Modal */}
      <ActivationModal
        isOpen={activationModal.isOpen}
        onClose={() => setActivationModal((prev) => ({ ...prev, isOpen: false }))}
        managerName={activationModal.managerName}
        email={activationModal.email}
        workspaceCode={activationModal.workspaceCode}
        activationUrl={activationModal.activationUrl}
        alreadyDispatched
        initialEmailSent={activationModal.emailSent}
        initialEmailMessage={activationModal.emailMessage}
        onInstantActivate={
          activationModal.id
            ? () => handleInstantActivate(activationModal.id!, activationModal.managerName)
            : undefined
        }
      />
    </div>
  );
};
