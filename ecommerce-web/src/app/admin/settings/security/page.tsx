"use client";

import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

const inputClass = "w-full rounded-xl border border-[#dfe4dc] bg-white py-3 pl-4 pr-11 outline-none focus:border-[#173f35]";

export default function SecuritySettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError(true);
      setNotice("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    setError(false);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/auth/password`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not update password.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password updated successfully.");
    } catch (reason) {
      setError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not update password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">Account security</h2>
        <p className="mt-1 text-sm text-[#718071]">Change the password for your signed-in administrator account.</p>
      </div>
      <form onSubmit={changePassword} className="max-w-xl pt-5">
        <label className="block text-sm font-semibold">
          Current password
          <PasswordInput required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} />
        </label>
        <label className="mt-5 block text-sm font-semibold">
          New password
          <PasswordInput required minLength={12} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} />
          <span className="mt-2 block text-xs font-normal text-[#718071]">Use at least 12 characters.</span>
        </label>
        <label className="mt-5 block text-sm font-semibold">
          Confirm new password
          <PasswordInput required minLength={12} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
        </label>
        {notice && <p role={error ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-[#edf1e9] text-[#536154]"}`}>{notice}</p>}
        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
            {busy ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </section>
  );
}
