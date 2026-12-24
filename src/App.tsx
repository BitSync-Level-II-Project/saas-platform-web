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
  UsersRound,
} from "lucide-react";
import "./App.css";
import "./TaskModule.css";
import siteTraceLogo from "./assets/SiteTrace-logo.svg";
import { TemplatesModule } from "./components/TemplateModule";
import { CollectedDataPage } from "./components/collected-data/CollectedDataPage";
import type { CollectedRecordSummary } from "./components/collected-data/collectedDataTypes";
import { listSubmissions } from "./services/submissionsApi";
import "./ModuleCompletion.css";

// Deemantha's Site Module (Module 2)
import "./SiteModule.css";
import SiteFilters from "./components/SiteFilters";
import SiteTable from "./components/SiteTable";
import SiteDetail from "./components/SiteDetail";
import AddSiteModal from "./components/AddSiteModal";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal";
import { siteService } from "./services/siteService";
import type { Site } from "./types";

// Task Management Module (Module 4)
import { OverviewPage } from "./components/OverviewPage";
import { SupervisorsPage } from "./components/SupervisorsPage";
import { TaskManagementPage } from "./components/TaskManagementPage";
import { CreateTaskPage } from "./components/CreateTaskPage";
import type { CreateTaskFormData } from "./components/CreateTaskPage";
import { TaskDetailsPage } from "./components/TaskDetailsPage";
import { taskService } from "./services/taskService";
import type { ApiTask } from "./services/taskService";
import { getPublishedTemplate } from "./services/templatesApi";
import type { AssigneeType, Task, TaskStatus } from "./components/taskTypes";
import type { NewSupervisor, Supervisor } from "./components/supervisorTypes";
import { listTaskSubmissions } from "./services/taskSubmissionsService";
import type { ApiTaskSubmission } from "./services/taskSubmissionsService";
import type { Submission } from "./components/submissionTypes";
import { ReviewContext } from "./components/reviewContext";
import type { ReviewEvent } from "./components/reviewContext";

// Alerts, Notifications & Audit Log Module (Module 5)
import { canViewAudit } from "./components/alerts/lib/permissions";
import type { AlertsTab, Nav } from "./components/alerts/navigation";
import { AlertBanner } from "./components/alerts/parts/AlertBanner";
import { NotificationBell } from "./components/alerts/parts/NotificationBell";
import { Toaster } from "./components/alerts/parts/Toaster";
import { AlertDetailsPage } from "./components/alerts/pages/AlertDetailsPage";
import { AlertsPage } from "./components/alerts/pages/AlertsPage";
import { AuditLogPage } from "./components/alerts/pages/AuditLogPage";
import { NotificationsPage } from "./components/alerts/pages/NotificationsPage";
import { RuleEditorPage } from "./components/alerts/pages/RuleEditorPage";
import { useSessionUser } from "./components/alerts/session";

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

// Convert a submission from the API into the shape the Submissions tab uses.
function toSubmission(s: ApiTaskSubmission): Submission {
  return {
    id: s.id,
    taskCode: s.taskId,
    taskTitle: s.templateName,
    submittedBy: s.submittedBy,
    site: s.site,
    source: s.source.toLowerCase() === "worker" ? "Worker" : "Stationed phone",
    submittedAt: new Date(s.submittedAt).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    status:
      s.reviewStatus === "approved"
        ? "Approved"
        : s.reviewStatus === "rejected"
          ? "Rejected"
          : "Pending",
    exception: false,
    data: s.answers.map((a) => ({ label: a.label, value: a.value })),
    reviewNote: s.reviewNote ?? "",
  };
}

// Convert a task from the API into the shape the Task pages use.
function toTask(t: ApiTask): Task {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    site: t.site,
    location: t.location,
    template: t.templateName,
    supervisor: t.supervisorId,
    dueDate: t.dueDate.slice(0, 10),
    instructions: t.instructions,
    status: t.status,
    assigneeType: t.assigneeType,
    assignee: t.assigneeId,
  };
}

function Shell() {
  const [page, setPage] = useState<Page>("sites");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [isTemplateEditing, setIsTemplateEditing] = useState(false);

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
  const [siteStatusFilter, setSiteStatusFilter] = useState("All");
  const [sitePage, setSitePage] = useState(1);
  const [siteLimit] = useState(10);
  const [siteTotal, setSiteTotal] = useState(0);
  const [siteTotalPages, setSiteTotalPages] = useState(1);
  const [isAddSiteModalOpen, setIsAddSiteModalOpen] = useState(false);
  const [siteToDelete, setSiteToDelete] = useState<Site | null>(null);
  const [isDeletingSite, setIsDeletingSite] = useState(false);
  const [deleteSiteError, setDeleteSiteError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    siteService
      .getSites(
        siteSearchTerm,
        siteStatusFilter,
        sitePage,
        siteLimit,
      )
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
  }, [
    siteSearchTerm,
    siteStatusFilter,
    sitePage,
    siteLimit,
    refreshTrigger,
  ]);

  const triggerRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleAddSite = async (newSiteData: {
    name: string;
    city: string;
    address?: string;
    supervisor: string;
  }) => {
    await siteService.addSite(newSiteData);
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
  // Task Module (Module 4) State & Handlers
  // -------------------------------------------------------------
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [tasksReload, setTasksReload] = useState(0);

  // Load the real tasks from the API whenever a Task/Supervisor page opens.
  const needsTasks =
    page === "tasks" || page === "supervisors" || page === "create" || page === "details";
  useEffect(() => {
    if (!needsTasks) return;
    let cancelled = false;
    taskService
      .listAllTasks()
      .then((data) => {
        if (!cancelled) {
          setTasks(data.map(toTask));
          setTasksError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setTasksError(
            err instanceof Error
              ? err.message
              : "Cannot connect to the API. Check that the backend is running.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [needsTasks, tasksReload]);

  // Supervisors = the names already saved on tasks, plus any registered here.
  const [registered, setRegistered] = useState<Supervisor[]>([]);
  const fromTasks = new Map<string, Supervisor>();
  for (const t of tasks) {
    const name = t.supervisor.trim();
    if (!name || name === "Unassigned" || fromTasks.has(name)) continue;
    fromTasks.set(name, {
      id: `task-${name}`,
      name,
      email: "",
      site: t.site,
      status: "Active",
      activationSent: true,
    });
  }
  const supervisors: Supervisor[] = [
    ...fromTasks.values(),
    ...registered.filter((r) => !fromTasks.has(r.name)),
  ];
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);

  // Load the real submissions when the Tasks page opens.
  const onTasksPage = page === "tasks";
  useEffect(() => {
    if (!onTasksPage) return;
    let cancelled = false;
    listTaskSubmissions()
      .then((items) => {
        if (!cancelled) {
          setSubmissions(items.map(toSubmission));
          setSubmissionsError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSubmissionsError(
            err instanceof Error ? err.message : "Could not load submissions.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [onTasksPage]);

  // Show the task title when the task is loaded, otherwise the template name.
  const submissionsView = submissions.map((s) => ({
    ...s,
    taskTitle: tasks.find((t) => t.code === s.taskCode)?.title ?? s.taskTitle,
  }));
  const [history, setHistory] = useState<Record<string, ReviewEvent[]>>({});

  const goTasks = () => setPage("tasks");
  const activeSupervisorNames = supervisors
    .filter((s) => s.status === "Active")
    .map((s) => s.name);

  const refreshTasks = () => setTasksReload((n) => n + 1);

  const createTask = async (data: CreateTaskFormData) => {
    const published = await getPublishedTemplate(data.templateId);
    await taskService.createTask({
      title: data.title,
      site: data.site,
      location: data.location,
      templateVersionId: published.versionId,
      supervisorId: data.supervisor,
      dueDate: data.dueDate,
      instructions: data.instructions || undefined,
    });
    refreshTasks();
    goTasks();
  };

  const saveTask = async (
    id: string,
    patch: { title?: string; supervisor?: string; dueDate?: string; instructions?: string },
  ) => {
    await taskService.updateTask(id, {
      title: patch.title,
      supervisorId: patch.supervisor,
      dueDate: patch.dueDate,
      instructions: patch.instructions,
    });
    refreshTasks();
  };

  const assignTask = async (id: string, type: AssigneeType, assigneeId: string) => {
    await taskService.assignTask(id, {
      assigneeType: type === "Worker" ? "WORKER" : "STATIONED_PHONE",
      assigneeId,
    });
    refreshTasks();
  };

  const unassignTask = async (id: string) => {
    await taskService.unassignTask(id);
    refreshTasks();
  };

  const archiveTask = async (id: string) => {
    await taskService.archiveTask(id);
    refreshTasks();
    goTasks();
  };
  const registerSupervisor = (data: NewSupervisor) =>
    setRegistered((prev) => [
      ...prev,
      { ...data, id: crypto.randomUUID(), status: "Pending", activationSent: false },
    ]);

  const sendActivation = (id: string) =>
    setRegistered((prev) =>
      prev.map((s) => (s.id === id ? { ...s, activationSent: true } : s)),
    );

  const addEvent = (id: string, action: ReviewEvent["action"], note: string) =>
    setHistory((prev) => ({
      ...prev,
      [id]: [
        ...(prev[id] ?? []),
        {
          at: new Date().toISOString().slice(0, 10),
          by: "Dinesh",
          action,
          note,
        },
      ],
    }));

  const reviewSubmission = (
    id: string,
    decision: "Approved" | "Rejected",
    note: string,
  ) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: decision, reviewNote: note } : s)),
    );
    setTasks((prev) =>
      prev.map((t) => {
        const sub = submissions.find((s) => s.id === id);
        if (sub && t.code === sub.taskCode) {
          const nextStatus: TaskStatus =
            decision === "Approved" ? "Complete" : "In progress";
          return {
            ...t,
            status: nextStatus,
          };
        }
        return t;
      }),
    );
    addEvent(id, decision, note);
  };

  const reassignSubmission = (id: string, worker: string) => {
    const sub = submissions.find((s) => s.id === id);
    if (!sub) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.code === sub.taskCode
          ? { ...t, assigneeType: "Worker", assignee: worker, status: "Assigned" }
          : t,
      ),
    );
    addEvent(id, "Reassigned", `Reassigned to ${worker}`);
  };

  // Alerts module navigation (respects Template editor unsaved-change lock)
  const alertsNav: Nav = {
    openAlerts: (tab) => {
      if (isTemplateEditing) return;
      setAlertsTab(tab);
      setPage("alerts");
      window.scrollTo(0, 0);
    },
    openAlert: (id) => {
      if (isTemplateEditing) return;
      setSelectedAlertId(id);
      setPage("alert-details");
      window.scrollTo(0, 0);
    },
    openRule: (id) => {
      if (isTemplateEditing) return;
      setEditingRuleId(id);
      setPage("rule-editor");
      window.scrollTo(0, 0);
    },
    openAudit: () => {
      if (isTemplateEditing) return;
      setPage("audit");
      window.scrollTo(0, 0);
    },
    openNotifications: () => {
      if (isTemplateEditing) return;
      setPage("notifications");
      window.scrollTo(0, 0);
    },
  };

  const current = page === "details" ? tasks.find((t) => t.id === taskId) : undefined;
  const activePage: Page =
    page === "create" || page === "details"
      ? "tasks"
      : page === "alert-details" || page === "rule-editor" || page === "notifications"
        ? "alerts"
        : page;
  const isM4Page =
    page === "overview" ||
    page === "supervisors" ||
    page === "tasks" ||
    page === "create" ||
    page === "details";
  const isAlertsPage =
    page === "alerts" ||
    page === "alert-details" ||
    page === "rule-editor" ||
    page === "audit" ||
    page === "notifications";

  return (
    <ReviewContext.Provider value={{ history, reassign: reassignSubmission }}>
      <div className="manager-layout">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="brand">
            <img className="brand-logo" src={siteTraceLogo} alt="SiteTrace" />
          </div>

          <div className="organization-card">
            <strong>Nova Industries</strong>
            <small>Manager</small>
          </div>

          <nav className="sidebar-nav" aria-label="Manager navigation">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const target = PAGE_OF[item.label];

              if (target) {
                const isActive = activePage === target;
                const isAuditRestricted =
                  target === "audit" && !canViewAudit(sessionUser.role);
                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`nav-item ${isActive ? "nav-item--active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                    disabled={isTemplateEditing || isAuditRestricted}
                    onClick={() => {
                      if (target === "sites") {
                        setSelectedSite(null);
                      }
                      if (target === "alerts") {
                        setAlertsTab(undefined);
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
                <div className="nav-item" key={item.label}>
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="profile">
              <span className="avatar avatar--small">DW</span>
              <div>
                <strong>Dinesh</strong>
                <small>My profile</small>
              </div>
            </div>

            <div className="nav-item sign-out">
              <LogOut size={17} strokeWidth={1.8} />
              <span>Sign out</span>
            </div>
          </div>
        </aside>

        {/* Page Content */}
        <div className="page-area">
          <header className="topbar">
            <div className="breadcrumb">
              <strong>Nova Industries</strong>
              <span>/ Manager</span>
            </div>

            <div className="topbar-actions">
              {page === "alerts" && (
                <button
                  type="button"
                  className="al-link-btn"
                  disabled={isTemplateEditing}
                  onClick={alertsNav.openNotifications}
                >
                  Notifications
                </button>
              )}
              <NotificationBell nav={alertsNav} />
              <span className="avatar">DW</span>
            </div>
          </header>

          <AlertBanner nav={alertsNav} />

          <main className="content">
            {/* TAB 1: TEMPLATES (Damith's Encapsulated Module) */}
            {page === "templates" && (
              <TemplatesModule onEditingChange={setIsTemplateEditing} />
            )}

            {/* TAB 2: COLLECTED DATA */}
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
                    <header className="page-header">
                      <h1 className="page-title">Sites</h1>
                      <p className="page-subtitle">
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
                          marginBottom: "16px",
                          fontSize: "14px",
                        }}
                      >
                        ⚠️ <strong>Backend Offline:</strong> {siteError}.
                        Ensure backend is running (<code>npm run start:dev</code>).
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
                {tasksError && (page === "tasks" || page === "supervisors") && (
                  <div className="notice">
                    Could not load tasks: {tasksError}. Check that the backend is running (npm run start:dev).
                  </div>
                )}
                {submissionsError && page === "tasks" && (
                  <div className="notice">
                    Could not load submissions: {submissionsError}
                  </div>
                )}
                {page === "overview" && <OverviewPage />}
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
                    submissions={submissionsView}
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
                    onSave={(patch) => saveTask(current.id, patch)}
                    onAssign={(type, assigneeId) => assignTask(current.id, type, assigneeId)}
                    onUnassign={() => unassignTask(current.id)}
                    onArchive={() => archiveTask(current.id)}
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
    </ReviewContext.Provider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Shell />
    </QueryClientProvider>
  );
}