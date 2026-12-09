"use client";

export function getAdminToken() {
  return window.sessionStorage.getItem("wildwood_admin_token");
}

export function adminHeaders(contentType = true) {
  const headers: Record<string, string> = {};
  if (contentType) headers["Content-Type"] = "application/json";
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/**
 * Wraps fetch with admin auth headers. On a 401 or 403 response it clears
 * the stored token and fires "wildwood-admin-session-expired" so the shell
 * can drop back to the login screen immediately, then throws so the caller's
 * error handler can show a local message while the shell transitions.
 */
export async function adminFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
    ...adminHeaders(false),
  };
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401 || response.status === 403) {
    window.sessionStorage.removeItem("wildwood_admin_token");
    window.dispatchEvent(new CustomEvent("wildwood-admin-session-expired", {
      detail: { status: response.status },
    }));
  }
  return response;
}

export function notifyStoreSettingsUpdated(faviconUrl?: string | null) {
  window.dispatchEvent(new CustomEvent("wildwood-store-settings-updated", { detail: { faviconUrl } }));
}
