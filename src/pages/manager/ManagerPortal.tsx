import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Bell,
  Building2,
  ChartNoAxesColumn,
  ClipboardList,
  FileText,
  History,
  House,
  LogOut,
  Sliders,
  UsersRound,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ViewConfigModal } from "../../components/auth/ViewConfigModal";
import "../../App.css";
import "../../TaskModule.css";
import siteTraceLogo from "../../assets/SiteTrace-logo.svg";
import { TemplatesModule } from "../../components/TemplateModule";
import { CollectedDataPage } from "../../components/collected-data/CollectedDataPage";
import type { CollectedRecordSummary } from "../../components/collected-data/collectedDataTypes";
import { listSubmissions } from "../../services/submissionsApi";
import "../../ModuleCompletion.css";

// Deemantha's Site Module (Module 2)
import "../../SiteModule.css";
import SiteFilters from "../../components/SiteFilters";
import SiteTable from "../../components/SiteTable";
import SiteDetail from "../../components/SiteDetail";
import AddSiteModal from "../../components/AddSiteModal";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";
import { siteService } from "../../services/siteService";
import type { Site } from "../../types";

// Task Management Module (Module 4)
import { OverviewPage } from "../../components/OverviewPage";
import { SupervisorsPage } from "../../components/SupervisorsPage";
import { TaskManagementPage } from "../../components/TaskManagementPage";
import { CreateTaskPage } from "../../components/CreateTaskPage";
import { TaskDetailsPage } from "../../components/TaskDetailsPage";
import { initialTasks } from "../../components/taskTypes";
import type { NewTask, Task } from "../../components/taskTypes";
import type { NewSupervisor, Supervisor } from "../../components/supervisorTypes";
import { initialSubmissions } from "../../components/submissionTypes";
import type { Submission } from "../../components/submissionTypes";
import { ReviewContext } from "../../components/reviewContext";
import type { ReviewEvent } from "../../components/reviewContext";

// Alerts, Notifications & Audit Log Module (Module 5)
import { canViewAudit } from "../../components/alerts/lib/permissions";
import type { AlertsTab, Nav } from "../../components/alerts/navigation";
import { AlertBanner } from "../../components/alerts/parts/AlertBanner";
import { NotificationBell } from "../../components/alerts/parts/NotificationBell";
import { Toaster } from "../../components/alerts/parts/Toaster";
import { AlertDetailsPage } from "../../components/alerts/pages/AlertDetailsPage";
import { AlertsPage } from "../../components/alerts/pages/AlertsPage";
import { AuditLogPage } from "../../components/alerts/pages/AuditLogPage";
import { NotificationsPage } from "../../components/alerts/pages/NotificationsPage";
import { RuleEditorPage } from "../../components/alerts/pages/RuleEditorPage";
import { useSessionUser } from "../../components/alerts/session";

type Page =
  | "overview"
  | "supervisors"
  | "sites"
  | "templates"
  | "tasks"
  | "create"
  | "details"
  | "collected"
  | "alerts"
  | "alert-details"
  | "rule-editor"
  | "audit"
  | "notifications";

const menuItems = [
  { label: "Overview", icon: House },
  { label: "Supervisors", icon: UsersRound },
  { label: "Sites", icon: Building2 },
  { label: "Templates", icon: FileText },
  { label: "Tasks", icon: ClipboardList },
  { label: "Collected data", icon: ChartNoAxesColumn },
  { label: "Alerts", icon: Bell },
  { label: "Audit log", icon: History },
];

const PAGE_OF: Record<string, Page> = {
  Overview: "overview",
  Supervisors: "supervisors",
  Sites: "sites",
  Templates: "templates",
  Tasks: "tasks",
  "Collected data": "collected",
  Alerts: "alerts",
  "Audit log": "audit",
};

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function normalizeModuleKey(key: string): string {
  return key === "warehouses" ? "sites" : key;
}

function ManagerShell() {
  const navigate = useNavigate();
  const {
    user,
    organization,
    supervisors: dbSupervisors,
    alerts: accountAlerts,
    addMember,
    resendActivation,
    updateMyViewConfig,
    logout,
  } = useAuth();

  const rawAllowed = user?.viewConfig?.allowedModules?.length
    ? user.viewConfig.allowedModules
    : Object.values(PAGE_OF);
  const allowedModules = Array.from(new Set(rawAllowed.map(normalizeModuleKey)));

  const normalizedDefault = user?.viewConfig?.defaultLanding
    ? normalizeModuleKey(user.viewConfig.defaultLanding)
    : undefined;
  const initialLanding = (
    normalizedDefault && allowedModules.includes(normalizedDefault)
      ? normalizedDefault
      : allowedModules[0] || "overview"
  ) as Page;

  const [page, setPage] = useState<Page>(initialLanding);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [isTemplateEditing, setIsTemplateEditing] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const [isCustomizeViewOpen, setIsCustomizeViewOpen] = useState(false);

  // Keep active page synchronized with backend-authorized modules
  useEffect(() => {
    const corePages: Page[] = [
      "overview",
      "supervisors",
      "sites",
      "templates",
      "tasks",
      "collected",
      "alerts",
      "audit",
    ];
    if (corePages.includes(page) && !allowedModules.includes(page)) {
      setPage(initialLanding);
    }
  }, [allowedModules, initialLanding, page]);

  // Alerts, Rules, Notifications & Audit Log navigation state
  const sessionUser = useSessionUser();
  const [alertsTab, setAlertsTab] = useState<AlertsTab | undefined>(undefined);
  const [selectedAlertId, setSelectedAlertId] = useState<string>("");
  const [editingRuleId, setEditingRuleId] = useState<string | undefined>(undefined);

  // Collected data module (Live PostgreSQL API)
  const [recordsRefresh, setRecordsRefresh] = useState(0);
  const [recordsResult, setRecordsResult] = useState<{
    key: string;
    items: CollectedRecordSummary[];
    error: string | null;
  }>({ key: "", items: [], error: null });

  const recordsRequestKey =
    page === "collected" ? `collected:${recordsRefresh}` : "";
  const isLoadingRecords =
    page === "collected" && recordsResult.key !== recordsRequestKey;
  const records = isLoadingRecords ? [] : recordsResult.items;
  const recordsError = isLoadingRecords ? null : recordsResult.error;

  useEffect(() => {
    if (page !== "collected") return;
    const controller = new AbortController();
    const requestKey = `collected:${recordsRefresh}`;

    listSubmissions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRecordsResult({ key: requestKey, items, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setRecordsResult({
            key: requestKey,
            items: [],
            error:
              err instanceof Error
                ? err.message
                : "Cannot connect to the API. Check that the backend is running.",
          });
        }
      });

    return () => controller.abort();
  }, [page, recordsRefresh]);

  // -------------------------------------------------------------
  // Deemantha's Site Management State (Live PostgreSQL API)
  // -------------------------------------------------------------
  const [sites, setSites] = useState<Site[]>([]);
  const [isLoadingSites, setIsLoadingSites] = useState(true);
  const [siteError, setSiteError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [selectedSite, setSelectedSite] = useState<Site | null>(null);
  const [siteSearchTerm, setSiteSearchTerm] = useState("");
  const [siteStatusFilter, setSiteStatusFilter] = useState<string>("All");
  const [sitePage, setSitePage] = useState(1);
  const [siteLimit] = useState(10);
  const [siteTotal, setSiteTotal] = useState(0);
  const [siteTotalPages, setSiteTotalPages] = useState(1);
  const [isAddSiteModalOpen, setIsAddSiteModalOpen] = useState(false);
  const [siteToDelete, setSiteToDelete] = useState<Site | null>(null);
  const [isDeletingSite, setIsDeletingSite] = useState(false);
  const [deleteSiteError, setDeleteSiteError] = useState<string | null>(null);

  const triggerRefresh = () => setRefreshTrigger((prev) => prev + 1);

  useEffect(() => {
    let isCancelled = false;

    siteService
      .getSites(siteSearchTerm, siteStatusFilter, sitePage, siteLimit)
      .then((data) => {
        if (!isCancelled) {
          if (data.total > 0 && sitePage > data.totalPages) {
            setSitePage(data.totalPages);
            return;
          }
          setSites(data.items);
          setSiteTotal(data.total);
          setSiteTotalPages(data.totalPages);
          setSiteError(null);
          setIsLoadingSites(false);
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to connect to backend API";
          setSiteError(msg);
          setSites([]);
          setSiteTotal(0);
          setSiteTotalPages(1);
          setIsLoadingSites(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [refreshTrigger, siteSearchTerm, siteStatusFilter, sitePage, siteLimit]);

  const handleAddSite = async (data: {
    name: string;
    city: string;
    address?: string;
    supervisor: string;
  }) => {
    await siteService.addSite(data);
    setIsAddSiteModalOpen(false);
    triggerRefresh();
  };

  const handleDeleteSite = (site: Site) => {
    setDeleteSiteError(null);
    setSiteToDelete(site);
  };

  const handleConfirmDeleteSite = async () => {
    if (!siteToDelete) return;
    setIsDeletingSite(true);
    setDeleteSiteError(null);

    try {
      await siteService.deleteSite(siteToDelete.id);
      if (selectedSite && selectedSite.id === siteToDelete.id) {
        setSelectedSite(null);
      }
      setSiteToDelete(null);
      if (sites.length === 1 && sitePage > 1) {
        setSitePage((prev) => Math.max(1, prev - 1));
      } else {
        triggerRefresh();
      }
    } catch (err: unknown) {
      setDeleteSiteError(
        err instanceof Error ? err.message : "Failed to delete site",
      );
    } finally {
      setIsDeletingSite(false);
    }
  };

  // -------------------------------------------------------------
  // Task Management State
  // -------------------------------------------------------------
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem("app_tasks");
    return saved ? JSON.parse(saved) : initialTasks;
  });

  // Real Supervisors synced from Supabase `users` table (role = SUPERVISOR)
  const supervisors: Supervisor[] = dbSupervisors.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    site: (u.scope || "Unassigned").replace(/\s+(warehouse|site)$/i, ""),
    status: u.status === "Active" ? "Active" : "Pending",
    activationSent: u.status === "Pending",
  }));

  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    const saved = localStorage.getItem("app_submissions");
    return saved ? JSON.parse(saved) : initialSubmissions;
  });

  const [reviewHistory, setReviewHistory] = useState<Record<string, ReviewEvent[]>>({});

  useEffect(() => {
    localStorage.setItem("app_tasks", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("app_submissions", JSON.stringify(submissions));
  }, [submissions]);

  const activeSupervisorNames = supervisors
    .filter((s) => s.status === "Active")
    .map((s) => s.name);

  const createTask = (payload: NewTask) => {
    const newTask: Task = {
      ...payload,
      id: String(Date.now()),
      code: `TSK-${Math.floor(1000 + Math.random() * 9000)}`,
      status: "Assigned",
      assigneeType: null,
      assignee: null,
    };
    setTasks((prev) => [newTask, ...prev]);
    setPage("tasks");
  };

  const updateTask = (id: string, patch: Partial<Task>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setPage("tasks");
  };

  const registerSupervisor = async (data: NewSupervisor) => {
    const res = await addMember({
      name: data.name,
      email: data.email,
      role: "SUPERVISOR",
      scope: `${data.site} site`,
    });
    if (!res.success) {
      alert(res.error || "Failed to register supervisor in database.");
    }
  };

  const sendActivation = async (id: string) => {
    const res = await resendActivation(id);
    if (!res.success && res.error) {
      alert(res.error);
    }
  };

  const reviewSubmission = (
    id: string,
    decision: "Approved" | "Rejected",
    note: string,
  ) => {
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, status: decision, reviewNote: note } : s,
      ),
    );
    const event: ReviewEvent = {
      at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      by: user?.name || "Manager",
      action: decision,
      note,
    };
    setReviewHistory((prev) => ({
      ...prev,
      [id]: [...(prev[id] ?? []), event],
    }));
  };

  const reassign = (submissionId: string, worker: string) => {
    const s = submissions.find((x) => x.id === submissionId);
    if (!s) return;
    const task = tasks.find((t) => t.code === s.taskCode);
    if (task) {
      updateTask(task.id, { assignee: worker, status: "In progress" });
    }
  };

  const current = tasks.find((t) => t.id === taskId);
  const goTasks = () => setPage("tasks");

  const alertsNav: Nav = {
    openAlerts: (tab) => {
      setAlertsTab(tab);
      setPage("alerts");
    },
    openAlert: (id: string) => {
      setSelectedAlertId(id);
      setPage("alert-details");
    },
    openRule: (id?: string) => {
      setEditingRuleId(id);
      setPage("rule-editor");
    },
    openAudit: () => setPage("audit"),
    openNotifications: () => setPage("notifications"),
  };

  const isAlertsPage =
    page === "alerts" ||
    page === "alert-details" ||
    page === "rule-editor" ||
    page === "audit" ||
    page === "notifications";

  const isM4Page =
    page === "overview" ||
    page === "supervisors" ||
    page === "tasks" ||
    page === "create" ||
    page === "details";

  const handleSignOut = () => {
    logout();
    navigate("/login");
  };

  const roleLabel =
    user?.role === "SUPERVISOR"
      ? "Supervisor"
      : user?.role === "WORKER"
        ? "Field Worker"
        : "Manager";

  const showAlertBanner = user?.viewConfig?.showAlertBanner !== false;
  const showKpiCards = user?.viewConfig?.showKpiCards !== false;
  const isCompact = user?.viewConfig?.density === "compact";
  const openAccountAlerts = accountAlerts.filter((a) => a.status === "Open").length;

  return (
    <ReviewContext.Provider
      value={{
        history: reviewHistory,
        reassign,
      }}
    >
      <div className="manager-layout">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="brand">
            <img className="brand-logo" src={siteTraceLogo} alt="SiteTrace Logo" />
          </div>

          <div className="organization-card">
            <strong>{organization?.name || "Workspace"}</strong>
            <small>{roleLabel}</small>
          </div>

          <nav className="sidebar-nav" aria-label="Operations navigation">
            {menuItems.map((item) => {
              const target = PAGE_OF[item.label];
              if (target && !allowedModules.includes(target)) {
                return null;
              }
              if (item.label === "Audit log" && !canViewAudit(sessionUser.role)) {
                return null;
              }

              const Icon = item.icon;
              const isActive =
                item.label === "Alerts"
                  ? isAlertsPage && page !== "audit"
                  : item.label === "Audit log"
                  ? page === "audit"
                  : page === target ||
                    (item.label === "Tasks" && (page === "create" || page === "details"));

              if (target) {
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isTemplateEditing}
                    className={`nav-item ${isActive ? "nav-item--active" : ""}`}
                    onClick={() => {
                      if (target === "sites") {
                        setSelectedSite(null);
                      }
                      if (target === "alerts") {
                        alertsNav.openAlerts();
                        return;
                      }
                      setPage(target);
                    }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>
                  </button>
                );
              }

              return (
                <div className={`nav-item ${isActive ? "nav-item--active" : ""}`} key={item.label}>
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="profile">
              <span className="avatar avatar--small">
                {user?.avatarInitials || "ST"}
              </span>
              <div>
                <strong>{user?.name || roleLabel}</strong>
                <small>{roleLabel}</small>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSignOutModalOpen(true)}
              className="nav-item sign-out cursor-pointer text-left w-full border-none bg-transparent hover:bg-slate-100/50"
              title="Sign Out"
            >
              <LogOut size={17} strokeWidth={1.8} />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        {/* Page Content */}
        <div className="page-area">
          <header className="topbar">
            <div className="breadcrumb">
              <strong>{organization?.name || "Workspace"}</strong>
              <span>/ {roleLabel}</span>
            </div>

            <div className="topbar-actions">
              <button
                type="button"
                className="al-link-btn cursor-pointer"
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                onClick={() => setIsCustomizeViewOpen(true)}
              >
                <Sliders size={14} />
                <span>Customize view</span>
              </button>
              <button
                type="button"
                className="al-link-btn cursor-pointer"
                disabled={isTemplateEditing}
                onClick={alertsNav.openNotifications}
              >
                Notifications
              </button>
              <NotificationBell nav={alertsNav} />
              <span className="avatar">
                {user?.avatarInitials || "ST"}
              </span>
            </div>
          </header>

          {showAlertBanner && <AlertBanner nav={alertsNav} />}

          <main className="content" style={isCompact ? { padding: "18px 20px" } : undefined}>
            {/* TAB 1: TEMPLATES (Damith's Encapsulated Module) */}
            {page === "templates" && (
              <TemplatesModule onEditingChange={setIsTemplateEditing} />
            )}

            {/* TAB 2: COLLECTED DATA (Live PostgreSQL Submissions API) */}
            {page === "collected" && (
              <CollectedDataPage
                records={records}
                loading={isLoadingRecords}
                error={recordsError}
                onRefresh={() => setRecordsRefresh((n) => n + 1)}
              />
            )}

            {/* TAB 3: SITES MODULE (Module 2) */}
            {page === "sites" && (
              <>
                {selectedSite ? (
                  <SiteDetail
                    site={selectedSite}
                    onBack={() => {
                      setSelectedSite(null);
                      triggerRefresh();
                    }}
                    onLocationAdded={triggerRefresh}
                    onSiteUpdated={(updated) => {
                      setSelectedSite(updated);
                      triggerRefresh();
                    }}
                    onDeleteSite={handleDeleteSite}
                  />
                ) : (
                  <section className="sites-section">
                    <header className="page-header" style={{ marginBottom: "1.5rem" }}>
                      <h1 className="page-title" style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                        Sites
                      </h1>
                      <p className="page-subtitle" style={{ color: "#64748B", fontSize: "0.875rem" }}>
                        Manage sites and their locations.
                      </p>
                    </header>

                    <SiteFilters
                      searchTerm={siteSearchTerm}
                      onSearchChange={(term) => {
                        setSiteSearchTerm(term);
                        setSitePage(1);
                      }}
                      statusFilter={siteStatusFilter}
                      onStatusChange={(status) => {
                        setSiteStatusFilter(status);
                        setSitePage(1);
                      }}
                      onAddClick={() => setIsAddSiteModalOpen(true)}
                    />

                    {siteError && (
                      <div
                        style={{
                          backgroundColor: "#FEE2E2",
                          color: "#B91C1C",
                          padding: "12px 16px",
                          borderRadius: "8px",
                          marginBottom: "1rem",
                        }}
                      >
                        {siteError}
                      </div>
                    )}

                    {isLoadingSites && sites.length === 0 ? (
                      <div
                        style={{
                          padding: "40px",
                          textAlign: "center",
                          color: "#6B7280",
                        }}
                      >
                        Loading sites from database...
                      </div>
                    ) : (
                      <SiteTable
                        sites={sites}
                        total={siteTotal}
                        currentPage={sitePage}
                        totalPages={siteTotalPages}
                        limit={siteLimit}
                        onPageChange={(p) => setSitePage(p)}
                        onOpenSite={(site) => setSelectedSite(site)}
                        onDeleteSite={handleDeleteSite}
                      />
                    )}

                    <AddSiteModal
                      isOpen={isAddSiteModalOpen}
                      onClose={() => setIsAddSiteModalOpen(false)}
                      onAddSite={handleAddSite}
                    />
                  </section>
                )}

                <ConfirmDeleteModal
                  isOpen={siteToDelete !== null}
                  title="Delete Site"
                  itemName={siteToDelete?.name || ""}
                  itemType="site"
                  isDeleting={isDeletingSite}
                  errorMessage={deleteSiteError}
                  onConfirm={handleConfirmDeleteSite}
                  onClose={() => {
                    if (!isDeletingSite) {
                      setSiteToDelete(null);
                      setDeleteSiteError(null);
                    }
                  }}
                />
              </>
            )}

            {/* TAB 4: TASK MANAGEMENT & SUPERVISORS (Module 4) */}
            {isM4Page && (
              <div className="m4">
                {page === "overview" && (
                  <OverviewPage
                    sites={sites}
                    supervisorsCount={supervisors.length}
                    tasksCount={tasks.length}
                    openAlertsCount={openAccountAlerts}
                    showKpiCards={showKpiCards}
                    customWelcomeNote={user?.viewConfig?.customWelcomeNote}
                    onViewAlert={() => alertsNav.openAlerts()}
                    onNavigateSites={() => {
                      if (allowedModules.includes("sites")) {
                        setPage("sites");
                      }
                    }}
                  />
                )}
                {page === "supervisors" && (
                  <SupervisorsPage
                    supervisors={supervisors}
                    onRegister={registerSupervisor}
                    onSendActivation={sendActivation}
                  />
                )}
                {page === "tasks" && (
                  <TaskManagementPage
                    tasks={tasks}
                    submissions={submissions}
                    onCreate={() => setPage("create")}
                    onOpen={(id) => {
                      setTaskId(id);
                      setPage("details");
                    }}
                    onReview={reviewSubmission}
                  />
                )}
                {page === "create" && (
                  <CreateTaskPage
                    supervisors={activeSupervisorNames}
                    onBack={goTasks}
                    onCreate={createTask}
                  />
                )}
                {page === "details" && current && (
                  <TaskDetailsPage
                    task={current}
                    supervisors={activeSupervisorNames}
                    onBack={goTasks}
                    onUpdate={(patch) => updateTask(current.id, patch)}
                    onDelete={() => deleteTask(current.id)}
                  />
                )}
              </div>
            )}

            {/* TAB 5: ALERTS, RULES, NOTIFICATIONS & AUDIT LOG (Module 5) */}
            {isAlertsPage && (
              <div className="alerts-module">
                {page === "alerts" && (
                  <AlertsPage
                    key={alertsTab ?? "alerts"}
                    nav={alertsNav}
                    initialTab={alertsTab}
                  />
                )}
                {page === "alert-details" && (
                  <AlertDetailsPage
                    key={selectedAlertId}
                    id={selectedAlertId}
                    nav={alertsNav}
                  />
                )}
                {page === "rule-editor" && (
                  <RuleEditorPage
                    key={editingRuleId ?? "new"}
                    id={editingRuleId}
                    nav={alertsNav}
                  />
                )}
                {page === "audit" && <AuditLogPage nav={alertsNav} />}
                {page === "notifications" && <NotificationsPage nav={alertsNav} />}
              </div>
            )}
          </main>
        </div>
        <Toaster />
      </div>

      {/* Sign Out Confirmation Modal */}
      {isSignOutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsSignOutModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold">
                  <LogOut className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Sign out of SiteTrace?</h3>
                  <p className="text-xs text-slate-500">Your current web session will end.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSignOutModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#ede9fe] text-[#5542f6] flex items-center justify-center font-bold text-sm border border-purple-200">
                  {user?.avatarInitials || "ST"}
                </div>
                <div>
                  <span className="font-semibold text-slate-900 text-sm block">
                    {user?.name || roleLabel}
                  </span>
                  <span className="text-xs text-slate-500">
                    {roleLabel} · {organization?.name || "Workspace"}
                  </span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-500 font-mono">
                Workspace: <span className="font-semibold text-slate-700">{organization?.workspaceCode || "—"}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsSignOutModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Stay signed in
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Personal Workspace View Customization Modal */}
      <ViewConfigModal
        isOpen={isCustomizeViewOpen}
        onClose={() => setIsCustomizeViewOpen(false)}
        targetUser={user}
        mode="self"
        onSave={({ viewConfig }) => updateMyViewConfig(viewConfig)}
      />
    </ReviewContext.Provider>
  );
}

export const ManagerPortal = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ManagerShell />
    </QueryClientProvider>
  );
};
