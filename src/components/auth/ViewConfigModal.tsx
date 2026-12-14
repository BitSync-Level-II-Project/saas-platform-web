import React, { useEffect, useState } from 'react';
import { Check, LayoutGrid, Sliders, X } from 'lucide-react';
import type { User, UserRole, UserViewConfig, ViewDensity } from '../../types';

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

interface ViewConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User | null;
  mode: 'admin-manage' | 'self';
  onSave: (payload: {
    scope?: string;
    role?: 'MANAGER' | 'SUPERVISOR' | 'WORKER';
    viewConfig: UserViewConfig;
  }) => Promise<{ success: boolean; error?: string }>;
}

export const ViewConfigModal: React.FC<ViewConfigModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  mode,
  onSave,
}) => {
  const role: UserRole = targetUser?.role ?? 'MANAGER';
  const isTargetAdmin = role === 'COMPANY_ADMIN';
  const moduleOptions = isTargetAdmin ? ADMIN_MODULE_OPTIONS : OPERATIONS_MODULE_OPTIONS;
  const canEditModules = mode === 'admin-manage' || isTargetAdmin;

  const [selectedRole, setSelectedRole] = useState<'MANAGER' | 'SUPERVISOR' | 'WORKER'>(
    role === 'SUPERVISOR' ? 'SUPERVISOR' : role === 'WORKER' ? 'WORKER' : 'MANAGER',
  );
  const [scope, setScope] = useState(targetUser?.scope || 'Organization-wide');
  const [allowedModules, setAllowedModules] = useState<string[]>([]);
  const [defaultLanding, setDefaultLanding] = useState('overview');
  const [density, setDensity] = useState<ViewDensity>('comfortable');
  const [showKpiCards, setShowKpiCards] = useState(true);
  const [showAlertBanner, setShowAlertBanner] = useState(true);
  const [customWelcomeNote, setCustomWelcomeNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !targetUser) return;
    const cfg = targetUser.viewConfig;
    const defaults = moduleOptions.map((m) => m.key);
    const normalizedIncoming = cfg?.allowedModules?.length
      ? Array.from(new Set(cfg.allowedModules.map((k) => (k === 'warehouses' ? 'sites' : k))))
      : defaults;
    const nextModules = normalizedIncoming;
    const normalizedLanding = cfg?.defaultLanding === 'warehouses' ? 'sites' : cfg?.defaultLanding;
    setSelectedRole(
      targetUser.role === 'SUPERVISOR'
        ? 'SUPERVISOR'
        : targetUser.role === 'WORKER'
          ? 'WORKER'
          : 'MANAGER',
    );
    setScope(targetUser.scope || 'Organization-wide');
    setAllowedModules(nextModules);
    setDefaultLanding(
      normalizedLanding && nextModules.includes(normalizedLanding)
        ? normalizedLanding
        : nextModules[0],
    );
    setDensity(cfg?.density || 'comfortable');
    setShowKpiCards(cfg?.showKpiCards ?? true);
    setShowAlertBanner(cfg?.showAlertBanner ?? true);
    setCustomWelcomeNote(cfg?.customWelcomeNote || '');
    setError(null);
  }, [isOpen, targetUser]);

  if (!isOpen || !targetUser) return null;

  const toggleModule = (key: string) => {
    if (!canEditModules) return;
    setAllowedModules((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev; // Always keep at least 1 module
        const next = prev.filter((k) => k !== key);
        if (defaultLanding === key) {
          setDefaultLanding(next[0]);
        }
        return next;
      }
      return [...prev, key];
    });
  };

  const applyPreset = (presetId: string) => {
    const preset = VIEW_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedRole(preset.role);
    setScope(preset.scope);
    if (preset.config.allowedModules) {
      setAllowedModules(preset.config.allowedModules);
    }
    if (preset.config.defaultLanding) {
      setDefaultLanding(preset.config.defaultLanding);
    }
    if (preset.config.density) {
      setDensity(preset.config.density);
    }
    if (typeof preset.config.showKpiCards === 'boolean') {
      setShowKpiCards(preset.config.showKpiCards);
    }
    if (typeof preset.config.showAlertBanner === 'boolean') {
      setShowAlertBanner(preset.config.showAlertBanner);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await onSave({
      ...(mode === 'admin-manage' && !isTargetAdmin ? { scope, role: selectedRole } : {}),
      viewConfig: {
        allowedModules,
        defaultLanding: allowedModules.includes(defaultLanding) ? defaultLanding : allowedModules[0],
        density,
        showKpiCards,
        showAlertBanner,
        warehouseAccess: targetUser.viewConfig?.warehouseAccess || ['ALL'],
        customWelcomeNote: customWelcomeNote.trim(),
      },
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || 'Failed to save view configuration.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#5542f6] flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {mode === 'self' ? 'Customize My Workspace View' : `Customize View · ${targetUser.name}`}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'self'
                  ? 'Personal preferences saved to your database profile across devices.'
                  : 'Configure modules, role, landing page, and dashboard widgets stored in Supabase.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === 'admin-manage' && !isTargetAdmin && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">
                  Quick Role Presets
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {VIEW_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-[#5542f6] hover:bg-[#f5f3ff] transition-colors cursor-pointer"
                    >
                      <span className="block text-xs font-semibold text-slate-800 leading-tight">
                        {preset.label}
                      </span>
                      <span className="block text-[10px] text-slate-500 mt-1">
                        {preset.config.allowedModules?.length} modules
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Access Role
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as 'MANAGER' | 'SUPERVISOR' | 'WORKER')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                  >
                    <option value="MANAGER">Manager</option>
                    <option value="SUPERVISOR">Supervisor</option>
                    <option value="WORKER">Field Worker</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Operational Scope
                  </label>
                  <input
                    type="text"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    placeholder="e.g. Organization-wide or Colombo Warehouse"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                  />
                </div>
              </div>
            </>
          )}

          {/* Module visibility toggles */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-[#5542f6]" />
                {canEditModules ? 'Enabled Navigation Modules' : 'Assigned Modules (Managed by Admin)'}
              </label>
              <span className="text-[11px] text-slate-500">
                {allowedModules.length} of {moduleOptions.length} active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {moduleOptions.map((mod) => {
                const enabled = allowedModules.includes(mod.key);
                return (
                  <button
                    key={mod.key}
                    type="button"
                    disabled={!canEditModules}
                    onClick={() => toggleModule(mod.key)}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                      enabled
                        ? 'border-[#5542f6] bg-[#f5f3ff]/70'
                        : 'border-slate-200 bg-white opacity-65'
                    } ${canEditModules ? 'cursor-pointer hover:border-[#5542f6]' : 'cursor-not-allowed'}`}
                  >
                    <div
                      className={`w-4 h-4 rounded-md mt-0.5 flex items-center justify-center shrink-0 border ${
                        enabled
                          ? 'bg-[#5542f6] border-[#5542f6] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {enabled && <Check className="w-3 h-3" />}
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-900">{mod.label}</span>
                      <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {mod.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Landing Page & Density */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                Default Landing Page
              </label>
              <select
                value={defaultLanding}
                onChange={(e) => setDefaultLanding(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
              >
                {moduleOptions
                  .filter((m) => allowedModules.includes(m.key))
                  .map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
                Interface Density
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['comfortable', 'compact'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDensity(opt)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      density === opt
                        ? 'border-[#5542f6] bg-[#ede9fe] text-[#5542f6]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dashboard Widget Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
              <div>
                <span className="block text-xs font-semibold text-slate-800">Show KPI Summary Cards</span>
                <span className="block text-[11px] text-slate-500">Top overview metrics grid</span>
              </div>
              <input
                type="checkbox"
                checked={showKpiCards}
                onChange={(e) => setShowKpiCards(e.target.checked)}
                className="w-4 h-4 accent-[#5542f6]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
              <div>
                <span className="block text-xs font-semibold text-slate-800">Show Live Alert Banner</span>
                <span className="block text-[11px] text-slate-500">Critical notifications banner</span>
              </div>
              <input
                type="checkbox"
                checked={showAlertBanner}
                onChange={(e) => setShowAlertBanner(e.target.checked)}
                className="w-4 h-4 accent-[#5542f6]"
              />
            </label>
          </div>

          {/* Custom Requirement / Welcome Note */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wide">
              Workspace Role Note / Requirement Banner (Optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={customWelcomeNote}
              onChange={(e) => setCustomWelcomeNote(e.target.value)}
              placeholder="e.g. Daily focus: verify Gampaha cold-storage checklist before 4 PM"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-semibold bg-[#5542f6] hover:bg-[#4834e0] text-white rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving to Database...' : 'Save Customized View'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
