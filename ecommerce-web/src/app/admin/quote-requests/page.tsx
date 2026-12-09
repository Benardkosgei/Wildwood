"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mail, Trash2, MessageSquare, ChevronDown } from "lucide-react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

type QuoteStatus = "PENDING" | "REPLIED" | "CLOSED";

/** Shape returned by the new QuoteRequest model endpoint. */
type QuoteRequest = {
  id: string;
  createdAt: string;
  status: QuoteStatus;
  adminNote: string | null;
  repliedAt: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  quantity: number;
  message: string | null;
  product: { name: string; sku: string; slug: string } | null;
};

/**
 * Legacy shape returned by the old AuditLog-based endpoint.
 * Kept so the page degrades gracefully if the server hasn't restarted yet.
 */
type LegacyQuoteRow = {
  id: string;
  createdAt: string;
  metadata?: {
    productName?: string;
    productSku?: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string | null;
    quantity?: number;
    message?: string | null;
  } | null;
};

/** Normalise either shape into a consistent QuoteRequest object. */
function normalise(row: QuoteRequest | LegacyQuoteRow): QuoteRequest {
  if ("status" in row && row.status) return row as QuoteRequest;
  // Legacy AuditLog row
  const m = (row as LegacyQuoteRow).metadata ?? {};
  return {
    id: row.id,
    createdAt: row.createdAt,
    status: "PENDING",
    adminNote: null,
    repliedAt: null,
    customerName:  m.customerName  ?? "—",
    customerEmail: m.customerEmail ?? "—",
    customerPhone: m.customerPhone ?? null,
    quantity:      m.quantity      ?? 0,
    message:       m.message       ?? null,
    product: m.productName
      ? { name: m.productName, sku: m.productSku ?? "", slug: "" }
      : null,
  };
}

const STATUS_STYLES: Record<QuoteStatus, string> = {
  PENDING: "bg-[#fff9eb] text-[#765b24]",
  REPLIED: "bg-[#e3f3e6] text-[#245b38]",
  CLOSED:  "bg-[#edf1e9] text-[#536154]",
};

function statusLabel(s: QuoteStatus | undefined): string {
  if (!s) return "Pending";
  return s.charAt(0) + s.slice(1).toLowerCase();
}

export default function AdminQuoteRequestsPage() {
  const [quotes, setQuotes]       = useState<QuoteRequest[]>([]);
  const [loading, setLoading]     = useState(true);
  const [notice, setNotice]       = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId]       = useState<string | null>(null);
  const [noteValues, setNoteValues] = useState<Record<string, string>>({});
  const noteRefs = useRef<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setNotice("");
    try {
      const res = await adminFetch(`${API_V1}/quote-requests`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const d = (await res.json()) as { message?: string | string[] };
        throw new Error(Array.isArray(d.message) ? d.message.join(", ") : (d.message ?? "Could not load quote requests."));
      }
      const data = (await res.json()) as (QuoteRequest | LegacyQuoteRow)[];
      setQuotes(Array.isArray(data) ? data.map(normalise) : []);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load quote requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus(id: string, status: QuoteStatus) {
    setBusyId(id);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Could not update status.");
      const updated = (await res.json()) as QuoteRequest;
      setQuotes((prev) => prev.map((q) => q.id === id ? { ...q, ...updated } : q));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveNote(id: string) {
    const note = noteValues[id] ?? "";
    setBusyId(id);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: note }),
      });
      if (!res.ok) throw new Error("Could not save note.");
      const updated = (await res.json()) as QuoteRequest;
      setQuotes((prev) => prev.map((q) => q.id === id ? { ...q, ...updated } : q));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not save note.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteQuote(id: string) {
    if (!confirm("Delete this quote request? This cannot be undone.")) return;
    setBusyId(id);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete quote request.");
      setQuotes((prev) => prev.filter((q) => q.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not delete quote request.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = quotes.filter((q) => q.status === "PENDING").length;

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#718071]">Sales enquiries</p>
          <h1 className="mt-1 text-3xl font-bold">
            Quote requests
            {pending > 0 && (
              <span className="ml-3 inline-block rounded-full bg-[#fff9eb] px-3 py-1 text-base font-bold text-[#765b24]">
                {pending} pending
              </span>
            )}
          </h1>
          <p className="mt-2 text-sm text-[#718071]">
            Customers requesting pricing on quote-only products.
          </p>
        </div>
      </div>

      {notice && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-[#edf1e9]" />
          ))}
        </div>
      ) : quotes.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-[#ccd4c8] p-8 text-center text-sm text-[#718071]">
          No quote requests yet.
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {quotes.map((q) => {
            const isExpanded = expandedId === q.id;
            const isBusy = busyId === q.id;
            const noteVal = noteValues[q.id] ?? (q.adminNote ?? "");

            return (
              <article
                key={q.id}
                className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white"
              >
                {/* ── Summary row ── */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedId(isExpanded ? null : q.id)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpandedId(isExpanded ? null : q.id); } }}
                  className="flex cursor-pointer flex-wrap items-center gap-4 px-5 py-4 hover:bg-[#fafbf8]"
                >
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-[#9aaa9a] transition-transform ${isExpanded ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-[#172117]">
                      {q.product?.name ?? "Unknown product"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#718071]">
                      {q.customerName} · {q.customerEmail}
                      {q.customerPhone ? ` · ${q.customerPhone}` : ""}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full bg-[#edf1e9] px-2.5 py-1 text-xs font-bold text-[#315a43]">
                    Qty {q.quantity}
                  </span>

                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[q.status] ?? STATUS_STYLES.PENDING}`}>
                    {statusLabel(q.status)}
                  </span>

                  <p className="shrink-0 text-xs text-[#718071]">
                    {new Date(q.createdAt).toLocaleDateString("en-KE", {
                      day: "numeric", month: "short", year: "numeric",
                    })}
                  </p>
                </div>

                {/* ── Expanded detail ── */}
                {isExpanded && (
                  <div className="border-t border-[#f0f3ee] px-5 pb-5 pt-4">
                    <div className="grid gap-5 sm:grid-cols-2">

                      {/* Customer details */}
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Customer</h3>
                        <dl className="mt-3 space-y-1.5 text-sm">
                          <div className="flex gap-2">
                            <dt className="w-14 shrink-0 text-[#9aaa9a]">Name</dt>
                            <dd className="font-semibold">{q.customerName}</dd>
                          </div>
                          <div className="flex gap-2">
                            <dt className="w-14 shrink-0 text-[#9aaa9a]">Email</dt>
                            <dd>
                              <a
                                href={`mailto:${q.customerEmail}?subject=Re: Quote for ${q.product?.name ?? "your enquiry"}`}
                                className="font-semibold text-[#173f35] underline underline-offset-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {q.customerEmail}
                              </a>
                            </dd>
                          </div>
                          {q.customerPhone && (
                            <div className="flex gap-2">
                              <dt className="w-14 shrink-0 text-[#9aaa9a]">Phone</dt>
                              <dd>{q.customerPhone}</dd>
                            </div>
                          )}
                          <div className="flex gap-2">
                            <dt className="w-14 shrink-0 text-[#9aaa9a]">Qty</dt>
                            <dd className="font-bold">{q.quantity}</dd>
                          </div>
                        </dl>

                        {q.message && (
                          <div className="mt-4">
                            <p className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Message</p>
                            <p className="mt-2 whitespace-pre-line rounded-xl bg-[#f7f8f4] p-3 text-sm text-[#536154]">
                              {q.message}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="space-y-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Status</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {(["PENDING", "REPLIED", "CLOSED"] as QuoteStatus[]).map((s) => (
                              <button
                                key={s}
                                type="button"
                                disabled={isBusy || q.status === s}
                                onClick={(e) => { e.stopPropagation(); void updateStatus(q.id, s); }}
                                className={[
                                  "rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:cursor-default",
                                  q.status === s
                                    ? `${STATUS_STYLES[s]} border-transparent`
                                    : "border-[#dfe4dc] text-[#536154] hover:border-[#173f35] disabled:opacity-50",
                                ].join(" ")}
                              >
                                {statusLabel(s)}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label
                            className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]"
                            htmlFor={`note-${q.id}`}
                          >
                            Internal note
                          </label>
                          <textarea
                            id={`note-${q.id}`}
                            rows={3}
                            value={noteVal}
                            onChange={(e) => {
                              noteRefs.current[q.id] = e.target.value;
                              setNoteValues((prev) => ({ ...prev, [q.id]: e.target.value }));
                            }}
                            onClick={(e) => e.stopPropagation()}
                            placeholder="Add an internal note…"
                            className="mt-2 w-full resize-y rounded-xl border border-[#dfe4dc] px-3 py-2 text-sm outline-none focus:border-[#173f35]"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => { e.stopPropagation(); void saveNote(q.id); }}
                            className="mt-2 rounded-full border border-[#173f35] px-3 py-1.5 text-xs font-bold text-[#173f35] transition hover:bg-[#f4f8f3] disabled:opacity-60"
                          >
                            {isBusy ? "Saving…" : "Save note"}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-[#f0f3ee] pt-4">
                          <a
                            href={`mailto:${q.customerEmail}?subject=Re: Quote for ${q.product?.name ?? "your enquiry"}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#173f35] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#245b4d]"
                          >
                            <Mail size={13} aria-hidden="true" />
                            Reply by email
                          </a>
                          {q.product && (
                            <a
                              href={`/products/${encodeURIComponent(q.product.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfe4dc] px-3 py-2 text-xs font-bold text-[#536154] transition hover:border-[#173f35] hover:text-[#173f35]"
                            >
                              <MessageSquare size={13} aria-hidden="true" />
                              View product
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => { e.stopPropagation(); void deleteQuote(q.id); }}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
