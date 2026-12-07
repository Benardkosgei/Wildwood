"use client";

import { useCallback, useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Ticket = {
  id: string;
  subject: string;
  message: string;
  status: string;
  response: string | null;
  createdAt: string;
  customer: {
    firstName: string | null;
    lastName: string | null;
    user: { email: string };
  };
};

const STATUSES = ["OPEN", "IN_PROGRESS", "CLOSED"] as const;
type TicketStatus = (typeof STATUSES)[number];

const textareaClass =
  "mt-2 w-full rounded-xl border border-[#cfd7cb] p-3 font-normal outline-none focus:border-[#173f35]";
const selectClass =
  "mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#173f35]";

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, TicketStatus>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_V1}/auth/admin/support`, {
        headers: adminHeaders(false),
        cache: "no-store",
      });
      const data = (await response.json()) as Ticket[] | { message?: string };
      if (!response.ok || !Array.isArray(data)) {
        throw new Error((data as { message?: string }).message ?? "Could not load support requests.");
      }
      setTickets(data);
      setDrafts(Object.fromEntries(data.map((ticket) => [ticket.id, ticket.response ?? ""])));
      setStatuses(
        Object.fromEntries(
          data.map((ticket) => [
            ticket.id,
            (STATUSES.includes(ticket.status as TicketStatus) ? ticket.status : "OPEN") as TicketStatus,
          ]),
        ),
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(ticket: Ticket, overrideStatus?: TicketStatus) {
    setBusy(ticket.id);
    setNotice("");
    const status = overrideStatus ?? statuses[ticket.id] ?? "IN_PROGRESS";
    try {
      const response = await fetch(`${API_V1}/auth/admin/support/${ticket.id}`, {
        method: "PATCH",
        headers: adminHeaders(true),
        body: JSON.stringify({ response: drafts[ticket.id] ?? "", status }),
      });
      const result = (await response.json()) as Ticket | { message?: string };
      if (!response.ok) {
        throw new Error((result as { message?: string }).message ?? "Could not update request.");
      }
      setTickets((items) =>
        items.map((item) => (item.id === ticket.id ? (result as Ticket) : item)),
      );
      setNotice("Support request updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update request.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-[900px] space-y-6 px-5 py-8 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#657d45]">Customer care</p>
        <h1 className="mt-2 text-3xl font-bold">Support requests</h1>
        <p className="mt-2 text-sm text-[#718071]">
          Review messages and save a response to the customer&apos;s account.
        </p>
      </header>

      {notice && (
        <p role="status" className="rounded-xl bg-[#edf1e9] p-3 text-sm text-[#315a43]">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[#718071]">Loading support requests…</p>
      ) : tickets.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-[#718071]">
          No support requests yet.
        </p>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => {
            const customerName =
              [ticket.customer.firstName, ticket.customer.lastName].filter(Boolean).join(" ") ||
              ticket.customer.user.email;

            return (
              <article
                key={ticket.id}
                className="space-y-4 rounded-2xl border border-[#dfe4dc] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold">{ticket.subject}</h2>
                    <p className="mt-1 text-sm text-[#718071]">
                      {customerName} · {new Date(ticket.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#edf1e9] px-3 py-1 text-xs font-bold">
                    {ticket.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="whitespace-pre-wrap rounded-xl bg-[#f7f8f4] p-4 text-sm">
                  {ticket.message}
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Response
                    <textarea
                      value={drafts[ticket.id] ?? ""}
                      onChange={(e) =>
                        setDrafts((current) => ({ ...current, [ticket.id]: e.target.value }))
                      }
                      maxLength={5000}
                      rows={4}
                      className={textareaClass}
                    />
                  </label>

                  <label className="block text-sm font-semibold">
                    Status
                    <select
                      value={statuses[ticket.id] ?? ticket.status}
                      onChange={(e) =>
                        setStatuses((current) => ({
                          ...current,
                          [ticket.id]: e.target.value as TicketStatus,
                        }))
                      }
                      className={selectClass}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    disabled={busy === ticket.id}
                    onClick={() => void save(ticket, "CLOSED")}
                    className="rounded-full border border-[#cfd7cb] px-5 py-2.5 text-sm font-bold text-[#718071] hover:border-[#173f35] hover:text-[#173f35] disabled:opacity-60"
                  >
                    {busy === ticket.id ? "Saving…" : "Close ticket"}
                  </button>
                  <button
                    type="button"
                    disabled={busy === ticket.id}
                    onClick={() => void save(ticket)}
                    className="rounded-full bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {busy === ticket.id ? "Saving…" : "Save response"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
