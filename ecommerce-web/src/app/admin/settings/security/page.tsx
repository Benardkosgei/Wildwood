"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { toast } from "@/lib/swal";

const inputClass =
  "w-full rounded-xl border border-[#dfe4dc] bg-white py-3 pl-4 pr-11 outline-none focus:border-[#173f35]";
const textInputClass =
  "mt-1.5 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm outline-none focus:border-[#173f35]";

type AdminUser = {
  userId: string;
  role: { name: string };
  user: { email: string };
};

const ROLES = ["ADMIN", "STORE_MANAGER", "SUPER_ADMIN"] as const;

export default function SecuritySettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminRole, setAdminRole] = useState<(typeof ROLES)[number]>("ADMIN");
  const [adminBusy, setAdminBusy] = useState(false);

  const loadAdminUsers = useCallback(async () => {
    try {
      const response = await adminFetch(`${API_V1}/auth/admin/users`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as AdminUser[];
      if (Array.isArray(data)) setAdminUsers(data);
    } catch {
      // Non-critical — silently ignore
    }
  }, []);

  useEffect(() => {
    void loadAdminUsers();
  }, [loadAdminUsers]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      void toast("error", "Passwords do not match", "New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await adminFetch(`${API_V1}/auth/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message) ? data.message.join(", ") : (data.message ?? "Could not update password."),
        );
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      void toast("success", "Password updated", "Your admin password has been changed.");
    } catch (reason) {
      void toast("error", "Could not update password", reason instanceof Error ? reason.message : "Could not update password.");
    } finally {
      setBusy(false);
    }
  }

  async function assignRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminBusy(true);
    try {
      const response = await adminFetch(`${API_V1}/auth/admin/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail.trim().toLowerCase(), role: adminRole }),
      });
      const data = (await response.json()) as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : (data.message ?? "Could not assign role."));
      }
      setAdminEmail("");
      void toast("success", "Role assigned", `${adminRole} role assigned successfully.`);
      await loadAdminUsers();
    } catch (reason) {
      void toast("error", "Could not assign role", reason instanceof Error ? reason.message : "Could not assign role.");
    } finally {
      setAdminBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
        <div className="border-b border-[#edf0ea] pb-5">
          <h2 className="text-xl font-bold">Account security</h2>
          <p className="mt-1 text-sm text-[#718071]">
            Change the password for your signed-in administrator account.
          </p>
        </div>
        <form onSubmit={changePassword} className="max-w-xl pt-5">
          <label className="block text-sm font-semibold">
            Current password
            <PasswordInput
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="mt-5 block text-sm font-semibold">
            New password
            <PasswordInput
              required
              minLength={12}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className={inputClass}
            />
            <span className="mt-2 block text-xs font-normal text-[#718071]">
              Use at least 12 characters.
            </span>
          </label>
          <label className="mt-5 block text-sm font-semibold">
            Confirm new password
            <PasswordInput
              required
              minLength={12}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={inputClass}
            />
          </label>
          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
        <div className="border-b border-[#edf0ea] pb-5">
          <h2 className="text-xl font-bold">Admin access</h2>
          <p className="mt-1 text-sm text-[#718071]">
            Grant administrator access to existing customer accounts. The user must already have
            registered.
          </p>
        </div>
        <form onSubmit={assignRole} className="max-w-xl pt-5 space-y-4">
          <label className="block text-sm font-semibold">
            User email address
            <input
              required
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@example.com"
              className={textInputClass}
            />
          </label>
          <label className="block text-sm font-semibold">
            Role
            <select
              value={adminRole}
              onChange={(e) => setAdminRole(e.target.value as (typeof ROLES)[number])}
              className={textInputClass}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end">
            <button type="submit" disabled={adminBusy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
              {adminBusy ? "Assigning…" : "Assign role"}
            </button>
          </div>
        </form>

        {adminUsers.length > 0 && (
          <div className="mt-6 border-t border-[#edf0ea] pt-5">
            <h3 className="text-sm font-bold">Current admin users</h3>
            <ul className="mt-3 divide-y divide-[#edf0ea]">
              {adminUsers.map((u) => (
                <li key={u.userId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="text-[#172117]">{u.user?.email ?? u.userId}</span>
                  <span className="rounded-full bg-[#edf1e9] px-2.5 py-1 text-xs font-bold text-[#315a43]">
                    {u.role?.name?.replace(/_/g, " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
