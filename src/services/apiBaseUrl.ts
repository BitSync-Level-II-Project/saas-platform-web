/**
 * Resolves the SiteTrace API base URL dynamically so the app works identically on:
 * - Localhost development (via Vite proxy or explicit localhost API URL)
 * - Public HTTPS tunnels / LAN IPs (same-origin `/api/v1` proxy so remote devices never hit `localhost`)
 * - Cloud production deployments (explicit non-local `VITE_API_URL` or reverse-proxied `/api/v1`)
 */
export function getApiBaseUrl(): string {
  const envUrl =
    import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
    import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    '';

  const isLocalEnvUrl =
    !envUrl || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(envUrl);

  if (!isLocalEnvUrl) {
    return envUrl;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') {
      return '/api/v1';
    }
  }

  return envUrl || '/api/v1';
}

export function getSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('bitsync_session_token');
}

export function getAuthHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = getSessionToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
