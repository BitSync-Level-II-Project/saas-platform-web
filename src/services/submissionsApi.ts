import type { CollectedRecordSummary } from '../components/collected-data/collectedDataTypes';
import { getApiBaseUrl, getSessionToken } from './apiBaseUrl';

const API_BASE_URL = getApiBaseUrl();

type SubmissionsListResponse = {
  items: CollectedRecordSummary[];
  total: number;
};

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

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const sessionToken = getSessionToken();
  if (sessionToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(
      'Cannot connect to the API. Check that the backend is running.',
      { cause: error },
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      getErrorMessage(payload, `Request failed (HTTP ${response.status}).`),
    );
  }

  if (payload === null) {
    throw new Error('The API returned an invalid JSON response.');
  }

  return payload as T;
}

export async function listSubmissions(
  signal?: AbortSignal,
): Promise<CollectedRecordSummary[]> {
  const data = await request<SubmissionsListResponse>('/submissions', {
    signal,
  });
  return Array.isArray(data.items) ? data.items : [];
}

export function getSubmission(
  id: string,
  signal?: AbortSignal,
): Promise<CollectedRecordSummary> {
  return request<CollectedRecordSummary>(
    `/submissions/${encodeURIComponent(id)}`,
    { signal },
  );
}
