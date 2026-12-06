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

export function notifyStoreSettingsUpdated(faviconUrl?: string | null) {
  window.dispatchEvent(new CustomEvent("wildwood-store-settings-updated", { detail: { faviconUrl } }));
}
