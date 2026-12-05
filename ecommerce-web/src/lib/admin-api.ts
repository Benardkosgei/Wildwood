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

export function notifyStoreSettingsUpdated() {
  window.dispatchEvent(new Event("wildwood-store-settings-updated"));
}
