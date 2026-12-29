const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';

export interface ApiTaskSubmission {
  id: string;
  taskId: string;
  templateName: string;
  site: string;
  submittedBy: string;
  source: string;
  submittedAt: string;
  reviewStatus: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedAt?: string;
  answers: { fieldId: string; label: string; value: string }[];
}

export async function listTaskSubmissions(): Promise<ApiTaskSubmission[]> {
  const response = await fetch(`${API_BASE_URL}/submissions`);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message?: unknown }).message)
        : `Failed to load submissions (HTTP ${response.status})`;
    throw new Error(message);
  }
  const items = (payload as { items?: ApiTaskSubmission[] } | null)?.items;
  return Array.isArray(items) ? items : [];
}