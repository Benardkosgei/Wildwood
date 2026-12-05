"use client";

import { useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type EmailStatus = {
  configured: Record<string, boolean>;
  complete: boolean;
};

const variables = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM", "SMTP_SECURE"];

export default function EmailSettingsPage() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/store-settings/admin/email-status`, { headers: adminHeaders(false) })
      .then(async (response) => {
        const data = await response.json() as EmailStatus & { message?: string | string[] };
        if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not check email configuration.");
        return data;
      })
      .then((data) => {
        if (active) setStatus(data);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not check email configuration.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">Email delivery (SMTP)</h2>
        <p className="mt-1 text-sm text-[#718071]">SMTP values are read from the API environment and are never saved in the settings database or returned to the browser.</p>
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 rounded-xl border border-[#edf0ea] bg-[#f7f8f4] p-4">
        <p className="font-semibold">
          {status ? (status.complete ? "SMTP environment is configured." : "SMTP environment is incomplete.") : "Checking environment…"}
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {variables.map((key) => (
            <li key={key} className="flex items-center justify-between gap-4 text-sm">
              <code className="text-[#536154]">{key}</code>
              <span className={status?.configured[key] ? "font-bold text-[#315a43]" : "text-[#9a4b43]"}>
                {status?.configured[key] ? "Set" : status ? "Missing" : "—"}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5">
        <h3 className="text-sm font-bold">Configure the API environment</h3>
        <p className="mt-1 text-sm leading-6 text-[#718071]">
          Add these variables to the API <code>.env</code> file, then restart the API process. Keep the password secret and do not commit the file.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-[#172117] p-4 text-xs leading-6 text-[#e2e8e1]">{`SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-mailbox
SMTP_PASSWORD=your-secret
SMTP_FROM="Wildwood Store <shop@example.com>"
SMTP_SECURE=false`}</pre>
        <p className="mt-4 rounded-xl border border-[#eadfca] bg-[#fff9eb] px-4 py-3 text-sm leading-6 text-[#765b24]">
          Quote requests use this SMTP configuration and are sent to the Contact email saved in General settings. Order and account emails are not yet sent by the application.
        </p>
      </div>
    </section>
  );
}
