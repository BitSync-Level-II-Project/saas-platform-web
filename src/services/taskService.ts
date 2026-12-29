const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';

export type ApiTaskStatus = 'Assigned' | 'In progress' | 'In review' | 'Complete';
export type ApiAssigneeType = 'WORKER' | 'STATIONED_PHONE';

export interface ApiTask {
  id: string;
  code: string;
  title: string;
  site: string;
  location: string;
  templateVersionId: string;
  templateName: string;
  templateVersion: number;
  supervisorId: string;
  dueDate: string;
  instructions: string;
  status: ApiTaskStatus;
  assigneeType: 'Worker' | 'Stationed phone' | null;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedTasksResponse {
  items: ApiTask[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateTaskInput {
  title: string;
  site: string;
  location: string;
  templateVersionId: string;
  supervisorId: string;
  dueDate: string;
  instructions?: string;
}

export interface UpdateTaskInput {
  title?: string;
  supervisorId?: string;
  dueDate?: string;
  instructions?: string;
}

export interface AssignTaskInput {
  assigneeType: ApiAssigneeType;
  assigneeId: string;
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
    if (Array.isArray(message)) {
      const joined = message
        .filter((item): item is string => typeof item === 'string')
        .join(' ');
      if (joined) return joined;
    }
  }
  return fallback;
}

async function send<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new Error('Cannot connect to the API. Check that the backend is running.');
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(getErrorMessage(payload, `${fallback} (HTTP ${response.status})`));
  }
  return payload as T;
}

function jsonInit(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

async function listTasksPage(query?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedTasksResponse> {
  const params = new URLSearchParams();
  if (query?.search?.trim()) params.append('search', query.search.trim());
  if (query?.status && query.status !== 'All') params.append('status', query.status);
  params.append('page', String(query?.page ?? 1));
  params.append('limit', String(query?.limit ?? 20));
  return send<PaginatedTasksResponse>(
    `/tasks?${params.toString()}`,
    {},
    'Failed to load tasks',
  );
}

export const taskService = {
  listTasks: (query?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedTasksResponse> => listTasksPage(query),

  // Loads every page so no task is hidden (the API allows 100 per page).
  listAllTasks: async (): Promise<ApiTask[]> => {
    const all: ApiTask[] = [];
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages && page <= 100) {
      const data = await listTasksPage({ page, limit: 100 });
      all.push(...data.items);
      totalPages = data.totalPages;
      page += 1;
    }
    return all;
  },

  createTask: (input: CreateTaskInput): Promise<ApiTask> =>
    send<ApiTask>('/tasks', jsonInit('POST', input), 'Failed to create task'),

  updateTask: (taskId: string, input: UpdateTaskInput): Promise<ApiTask> =>
    send<ApiTask>(
      `/tasks/${encodeURIComponent(taskId)}`,
      jsonInit('PATCH', input),
      'Failed to update task',
    ),

  archiveTask: (taskId: string): Promise<unknown> =>
    send<unknown>(
      `/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' },
      'Failed to archive task',
    ),

  assignTask: (taskId: string, input: AssignTaskInput): Promise<ApiTask> =>
    send<ApiTask>(
      `/tasks/${encodeURIComponent(taskId)}/assignment`,
      jsonInit('PUT', input),
      'Failed to assign task',
    ),

  unassignTask: (taskId: string): Promise<unknown> =>
    send<unknown>(
      `/tasks/${encodeURIComponent(taskId)}/assignment`,
      { method: 'DELETE' },
      'Failed to unassign task',
    ),
};