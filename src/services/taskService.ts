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

export const taskService = {
  listTasks: async (query?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedTasksResponse> => {
    const params = new URLSearchParams();
    if (query?.search?.trim()) params.append('search', query.search.trim());
    if (query?.status && query.status !== 'All') params.append('status', query.status);
    params.append('page', String(query?.page ?? 1));
    params.append('limit', String(query?.limit ?? 20));

    const response = await fetch(`${API_BASE_URL}/tasks?${params.toString()}`);
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        getErrorMessage(payload, `Failed to load tasks (HTTP ${response.status})`),
      );
    }
    return payload as PaginatedTasksResponse;
  },

  createTask: async (input: CreateTaskInput): Promise<ApiTask> => {
    const response = await fetch(`${API_BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        getErrorMessage(payload, `Failed to create task (HTTP ${response.status})`),
      );
    }
    return payload as ApiTask;
  },

  assignTask: async (taskId: string, input: AssignTaskInput): Promise<ApiTask> => {
    const response = await fetch(
      `${API_BASE_URL}/tasks/${encodeURIComponent(taskId)}/assignment`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        getErrorMessage(payload, `Failed to assign task (HTTP ${response.status})`),
      );
    }
    return payload as ApiTask;
  },
};
