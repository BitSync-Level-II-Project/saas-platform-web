import { Operations } from '../../components/alerts/Operations';
import { WorkerDirectory } from '../../components/WorkerDirectory';
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Building2,
  ChartNoAxesColumn,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  House,
  LogOut,
  ShieldAlert,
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
import { taskService } from "../../services/taskService";
import "../../ModuleCompletion.css";

// Site Management Module (Module 2)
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
import type { NewTask, Task } from "../../components/taskTypes";
import type { NewSupervisor, Supervisor } from "../../components/supervisorTypes";
import type { Submission } from "../../components/submissionTypes";
import { ReviewContext } from "../../components/reviewContext";
import type { ReviewEvent } from "../../components/reviewContext";

type Page =
  | "overview"
  | "operations"
  | "workers"
  | "supervisors"
  | "sites"
  | "templates"
  | "tasks"
  | "create"
  | "details"
  | "collected"
  | "alerts"
  | "audit"
  | "notifications";

const menuItems = [
  { label: "Overview", icon: House },
  { label: "Workers", icon: UsersRound },
  { label: "Supervisors", icon: UsersRound },
  { label: "Sites", icon: Building2 },
  { label: "Templates", icon: FileText },
  { label: "Tasks", icon: ClipboardList },
  { label: "Collected data", icon: ChartNoAxesColumn },
  { label: "Alerts & rules", icon: Bell },
  { label: "Alerts", icon: Bell },
  { label: "Audit log", icon: History },
];

const PAGE_OF: Record<string, Page> = {
  Overview: "overview",
  Workers: "workers",
  "Alerts & rules": "operations",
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

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

function ManagerShell() {
  const navigate = useNavigate();
  const {
    user,
    organization,
    supervisors: dbSupervisors,
    alerts: userAlerts,
    activityLogs: userActivityLogs,
    addMember,
    resendActivation,
    resolveAlert,
    updateMyViewConfig,
    logout,
  } = useAuth();

  const userId = user?.id ?? "anonymous";

  const rawAllowed = user?.viewConfig?.allowedModules?.length
    ? user.viewConfig.allowedModules
    : Object.values(PAGE_OF);
  const allowedModules = Array.from(new Set(rawAllowed.map(normalizeModuleKey)));

  const showWorkers = user?.role === 'MANAGER';
  const showOperations = !!user && user.role !== 'WORKER' && allowedModules.includes('alerts');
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
  const [resolvingAlertId, setResolvingAlertId] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState("");

  // Clear React Query cache when account changes (state resets via ManagerShell key)
  useEffect(() => {
    queryClient.clear();
  }, [userId]);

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
  const activePage: Page =
    corePages.includes(page) && !allowedModules.includes(page)
      ? initialLanding
      : page;

  // -------------------------------------------------------------
  // Collected Data Module (Live User-Scoped PostgreSQL API)
  // -------------------------------------------------------------
  const [recordsRefresh, setRecordsRefresh] = useState(0);
  const [recordsResult, setRecordsResult] = useState<{
    key: string;
    items: CollectedRecordSummary[];
    error: string | null;
  }>({ key: "", items: [], error: null });

  const recordsRequestKey =
    activePage === "collected" ? `collected:${userId}:${recordsRefresh}` : "";
  const isLoadingRecords =
    activePage === "collected" && recordsResult.key !== recordsRequestKey;
  const records = isLoadingRecords ? [] : recordsResult.items;
  const recordsError = isLoadingRecords ? null : recordsResult.error;

  useEffect(() => {
    if (activePage !== "collected") return;
    const controller = new AbortController();
    const requestKey = `collected:${userId}:${recordsRefresh}`;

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
  }, [activePage, userId, recordsRefresh]);

  // -------------------------------------------------------------
  // Site Management State (Live User-Scoped PostgreSQL API)
  // -------------------------------------------------------------
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [overviewSites, setOverviewSites] = useState<Site[]>([]);

  const [selectedSite, setSelectedSite] = useState<Site | null>(null);
  const [siteSearchTerm, setSiteSearchTerm] = useState("");
  const [siteStatusFilter, setSiteStatusFilter] = useState<string>("All");
  const [sitePage, setSitePage] = useState(1);
  const [siteLimit] = useState(10);
  const [isAddSiteModalOpen, setIsAddSiteModalOpen] = useState(false);
  const [siteToDelete, setSiteToDelete] = useState<Site | null>(null);
  const [isDeletingSite, setIsDeletingSite] = useState(false);
  const [deleteSiteError, setDeleteSiteError] = useState<string | null>(null);

  const [sitesResult, setSitesResult] = useState<{
    key: string;
    items: Site[];
    total: number;
    totalPages: number;
    error: string | null;
  }>({ key: "", items: [], total: 0, totalPages: 1, error: null });

  const sitesRequestKey = `${userId}:${refreshTrigger}:${siteSearchTerm}:${siteStatusFilter}:${sitePage}:${siteLimit}`;
  const isLoadingSites = sitesResult.key !== sitesRequestKey;
  const sites = sitesResult.items;
  const siteTotal = sitesResult.total;
  const siteTotalPages = sitesResult.totalPages;
  const siteError = sitesResult.error;

  const triggerRefresh = () => setRefreshTrigger((prev) => prev + 1);

  // Unfiltered sites list for Operations Overview (independent of Sites tab search/filter)
  useEffect(() => {
    let isCancelled = false;

    siteService
      .getSites("", "All", 1, 100)
      .then((data) => {
        if (!isCancelled) {
          setOverviewSites(data.items);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setOverviewSites([]);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [userId, refreshTrigger]);

  // Filtered & paginated sites list for the Sites tab
  useEffect(() => {
    let isCancelled = false;
    const requestKey = sitesRequestKey;

    siteService
      .getSites(siteSearchTerm, siteStatusFilter, sitePage, siteLimit)
      .then((data) => {
        if (!isCancelled) {
          if (data.total > 0 && sitePage > data.totalPages) {
            setSitePage(data.totalPages);
            return;
          }
          setSitesResult({
            key: requestKey,
            items: data.items,
            total: data.total,
            totalPages: data.totalPages,
            error: null,
          });
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to connect to backend API";
          setSitesResult({
            key: requestKey,
            items: [],
            total: 0,
            totalPages: 1,
            error: msg,
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [sitesRequestKey, siteSearchTerm, siteStatusFilter, sitePage, siteLimit]);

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
  // Per-User Isolated Task & Submission State (Live DB + User-Scoped Storage)
  // -------------------------------------------------------------
  const tasksStorageKey = `sitetrace_tasks_${userId}`;
  const submissionsStorageKey = `sitetrace_submissions_${userId}`;

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const raw = localStorage.getItem(tasksStorageKey);
      return raw ? (JSON.parse(raw) as Task[]) : [];
    } catch {
      return [];
    }
  });
  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    try {
      const raw = localStorage.getItem(submissionsStorageKey);
      return raw ? (JSON.parse(raw) as Submission[]) : [];
    } catch {
      return [];
    }
  });
  const [reviewHistory, setReviewHistory] = useState<Record<string, ReviewEvent[]>>({});

  // Load user-scoped tasks from backend API + user-namespaced local storage
  useEffect(() => {
    let cancelled = false;
    localStorage.removeItem("app_tasks");
    localStorage.removeItem("app_submissions");
    localStorage.removeItem("app_supervisors");

    const savedLocalTasks: Task[] = (() => {
      try {
        const raw = localStorage.getItem(tasksStorageKey);
        return raw ? (JSON.parse(raw) as Task[]) : [];
      } catch {
        return [];
      }
    })();

    taskService
      .listTasks({ page: 1, limit: 50 })
      .then((res) => {
        if (cancelled) return;
        const apiTasks: Task[] = res.items.map((t) => ({
          id: t.id,
          code: t.code,
          title: t.title,
          site: t.site,
          location: t.location,
          template: t.templateName,
          supervisor: t.supervisorId,
          dueDate: t.dueDate,
          instructions: t.instructions,
          status: t.status === "In review" ? "In progress" : t.status,
          assigneeType: t.assigneeType,
          assignee: t.assigneeId,
        }));
        const apiIds = new Set(apiTasks.map((t) => t.id));
        const merged = [
          ...apiTasks,
          ...savedLocalTasks.filter((localTask) => !apiIds.has(localTask.id)),
        ];
        setTasks(merged);
      })
      .catch(() => {
        // Keep user-scoped tasks if API task fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [userId, tasksStorageKey]);

  const persistUserTasks = (next: Task[]) => {
    setTasks(next);
    localStorage.setItem(tasksStorageKey, JSON.stringify(next));
  };

  const persistUserSubmissions = (next: Submission[]) => {
    setSubmissions(next);
    localStorage.setItem(submissionsStorageKey, JSON.stringify(next));
  };

  // Real Supervisors synced from backend `users` table (strictly scoped to THIS manager)
  const supervisors: Supervisor[] = dbSupervisors.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    site: (u.scope || "Unassigned").replace(/\s+(warehouse|site)$/i, ""),
    status: u.status === "Active" ? "Active" : "Pending",
    activationSent: u.status === "Pending",
  }));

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
    persistUserTasks([newTask, ...tasks]);
    setPage("tasks");
  };

  const updateTask = (id: string, patch: Partial<Task>) => {
    persistUserTasks(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const deleteTask = (id: string) => {
    persistUserTasks(tasks.filter((t) => t.id !== id));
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
    persistUserSubmissions(
      submissions.map((s) =>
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

  const isM4Page =
    activePage === "overview" ||
    activePage === "supervisors" ||
    activePage === "tasks" ||
    activePage === "create" ||
    activePage === "details";

  const handleSignOut = () => {
    queryClient.clear();
    logout();
    navigate("/login");
  };

  const handleResolveAlert = async (alertId: string) => {
    setResolvingAlertId(alertId);
    await resolveAlert(alertId);
    setResolvingAlertId(null);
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
  const openUserAlerts = userAlerts.filter((a) => a.status === "Open");

  const filteredAuditLogs = userActivityLogs.filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.memberName.toLowerCase().includes(q) ||
      log.memberRole.toLowerCase().includes(q) ||
      log.activity.toLowerCase().includes(q)
    );
  });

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
              if (target === 'workers' ? !showWorkers :
                  target === 'operations' ? !showOperations : !allowedModules.includes(target)) {
                return null;
              }

              const Icon = item.icon;
              const isActive =
                item.label === "Alerts"
                  ? activePage === "alerts" || activePage === "notifications"
                  : activePage === target ||
                    (item.label === "Tasks" && (activePage === "create" || activePage === "details"));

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
                    setPage(target);
                  }}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </button>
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
                onClick={() => setPage("notifications")}
              >
                Notifications{openUserAlerts.length > 0 ? ` (${openUserAlerts.length})` : ""}
              </button>
              <button
                type="button"
                className="al-bell cursor-pointer"
                title="My notifications"
                onClick={() => setPage("notifications")}
              >
                <Bell size={18} />
                {openUserAlerts.length > 0 && <span className="al-bell-dot" />}
              </button>
              <span className="avatar">
                {user?.avatarInitials || "ST"}
              </span>
            </div>
          </header>

          {/* Per-User Live Alert Banner (only shown if THIS user has real open alerts) */}
          {showAlertBanner && openUserAlerts.length > 0 && (
            <div
              style={{
                background: "#fffbeb",
                borderBottom: "1px solid #fde68a",
                padding: "10px 28px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "13px",
                color: "#92400e",
              }}
            >
              <span>
                <strong>{openUserAlerts[0].title}:</strong> {openUserAlerts[0].description}
              </span>
              <button
                type="button"
                className="al-link-btn cursor-pointer"
                onClick={() => setPage("alerts")}
              >
                Review alerts
              </button>
            </div>
          )}

          <main className="content" style={isCompact ? { padding: "18px 20px" } : undefined}>
            {/* TAB 1: TEMPLATES (Live User-Scoped PostgreSQL API) */}
            {activePage === "templates" && (
              <TemplatesModule key={userId} onEditingChange={setIsTemplateEditing} />
            )}

            {/* TAB 2: COLLECTED DATA (Live User-Scoped PostgreSQL Submissions API) */}
            {activePage === "collected" && (
              <CollectedDataPage
                records={records}
                loading={isLoadingRecords}
                error={recordsError}
                onRefresh={() => setRecordsRefresh((n) => n + 1)}
              />
            )}

            {/* TAB 3: SITES MODULE (Live User-Scoped PostgreSQL API) */}
            {activePage === "sites" && (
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
                        Manage your own sites and their locations.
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
                        Loading your sites from database...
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

            {/* TAB 4: OVERVIEW, SUPERVISORS & TASKS (Strictly User-Scoped) */}
            {isM4Page && (
              <div className="m4">
                {activePage === "overview" && (
                  <OverviewPage
                    sites={overviewSites}
                    supervisorsCount={supervisors.length}
                    tasksCount={tasks.length}
                    openAlertsCount={openUserAlerts.length}
                    showKpiCards={showKpiCards}
                    customWelcomeNote={user?.viewConfig?.customWelcomeNote}
                    onViewAlert={() => setPage("alerts")}
                    onNavigateSites={() => {
                      if (allowedModules.includes("sites")) {
                        setPage("sites");
                      }
                    }}
                  />
                )}
                {activePage === "supervisors" && (
                  <SupervisorsPage
                    supervisors={supervisors}
                    onRegister={registerSupervisor}
                    onSendActivation={sendActivation}
                  />
                )}
                {activePage === "tasks" && (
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
                {activePage === "create" && (
                  <CreateTaskPage
                    supervisors={activeSupervisorNames}
                    onBack={goTasks}
                    onCreate={createTask}
                  />
                )}
                {activePage === "details" && current && (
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

            {activePage === 'operations' && showOperations && <Operations auditAllowed={allowedModules.includes('audit')}/>}
            {activePage === 'workers' && showWorkers && <WorkerDirectory/>}
            {/* TAB 5: ALERTS & NOTIFICATIONS (Per-User Activity & Alerts) */}
            {(activePage === "alerts" || activePage === "notifications") && (
              <div className="m1-tw-scope max-w-5xl mx-auto space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {activePage === "notifications" ? "My Notifications" : "My Alerts"}
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Showing only alerts and notifications belonging to {user?.name}.
                  </p>
                </div>

                {userAlerts.length === 0 ? (
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <h3 className="text-sm font-semibold text-slate-800">No alerts for your account</h3>
                    <p className="text-xs text-slate-500">
                      Alerts related to your sites, supervisors, and account will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {userAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`bg-white border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          alert.status === "Open" ? "border-amber-200/90" : "border-slate-200/80 opacity-75"
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                              alert.status === "Open"
                                ? "bg-amber-50 text-amber-600"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {alert.status === "Open" ? (
                              <AlertTriangle className="w-5 h-5" />
                            ) : (
                              <ShieldAlert className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">{alert.title}</h3>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  alert.status === "Open"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {alert.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">{alert.description}</p>
                            <p className="text-[11px] text-slate-400 mt-1.5">
                              {formatDateTime(alert.timestamp)}
                            </p>
                          </div>
                        </div>

                        {alert.status === "Open" && (
                          <button
                            type="button"
                            disabled={resolvingAlertId === alert.id}
                            onClick={() => handleResolveAlert(alert.id)}
                            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            {resolvingAlertId === alert.id ? "Resolving..." : "Mark Resolved"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: AUDIT LOG (Per-User Activity Trail) */}
            {activePage === "audit" && (
              <div className="m1-tw-scope max-w-5xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Audit Log</h1>
                    <p className="text-sm text-slate-500 mt-1">
                      Audit history for {user?.name} and your team.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter activity..."
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#5542f6]/20 focus:border-[#5542f6]"
                  />
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-[#fafafa]">
                      <tr>
                        <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Member
                        </th>
                        <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Action
                        </th>
                        <th className="py-3 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">
                          Timestamp
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAuditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-10 text-center text-slate-400 text-sm">
                            No audit log entries recorded for your account yet.
                          </td>
                        </tr>
                      ) : (
                        filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-4 px-6">
                              <p className="font-semibold text-slate-900 text-sm">{log.memberName}</p>
                              <p className="text-xs text-slate-400 mt-0.5">{log.memberRole}</p>
                            </td>
                            <td className="py-4 px-6 text-sm text-slate-600">{log.activity}</td>
                            <td className="py-4 px-6 text-sm text-slate-400 text-right whitespace-nowrap">
                              {formatDateTime(log.when)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Sign Out Confirmation Modal */}
      {isSignOutModalOpen && (
        <div
          className="m1-tw-scope fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in"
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
  const { user } = useAuth();
  return (
    <QueryClientProvider client={queryClient}>
      <ManagerShell key={user?.id ?? "anonymous"} />
    </QueryClientProvider>
  );
};
