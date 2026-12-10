"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mail, Trash2, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1, mediaUrl } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { DataTable } from "@/components/admin/data-table";

type QuoteStatus = "PENDING" | "REPLIED" | "CLOSED";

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
  product: {
    name: string;
    sku: string;
    slug: string;
    images: { url: string; altText: string | null }[];
  } | null;
};

type ApiResponse = {
  items: QuoteRequest[];
  total: number;
  take: number;
  skip: number;
};

const STATUS_STYLES: Record<QuoteStatus, string> = {
  PENDING: "bg-[#fff9eb] text-[#765b24]",
  REPLIED: "bg-[#e3f3e6] text-[#245b38]",
  CLOSED:  "bg-[#edf1e9] text-[#536154]",
};

const PAGE_SIZE = 25;

function statusLabel(s: QuoteStatus) {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

// ── Detail drawer ────────────────────────────────────────────────────────────
function QuoteDrawer({
  quote,
  onClose,
  onUpdated,
  onDeleted,
}: {
  quote: QuoteRequest;
  onClose: () => void;
  onUpdated: (q: QuoteRequest) => void;
  onDeleted: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(quote.adminNote ?? "");
  const [noteSaved, setNoteSaved] = useState(false);

  async function updateStatus(status: QuoteStatus) {
    setBusy(true);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Could not update status.");
      onUpdated({ ...quote, ...((await res.json()) as QuoteRequest) });
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    setBusy(true);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: note }),
      });
      if (!res.ok) throw new Error("Could not save note.");
      onUpdated({ ...quote, ...((await res.json()) as QuoteRequest) });
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2000);
    } finally {
      setBusy(false);
    }
  }

  async function deleteQuote() {
    if (!confirm("Delete this quote request? This cannot be undone.")) return;
    setBusy(true);
    try {
      const res = await adminFetch(`${API_V1}/quote-requests/${quote.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete.");
      onDeleted(quote.id);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const img = quote.product?.images?.[0];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end" aria-modal="true" role="dialog">
      {/* Backdrop */}
      <button
        type="button"
        className="absolute inset-0 bg-[#172117]/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-label="Close"
      />

      {/* Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-[520px] flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start gap-4 border-b border-[#edf0ea] px-6 py-5">
          {img ? (
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#edf1e9]">
              <Image
                src={mediaUrl(img.url)}
                alt={img.altText ?? quote.product?.name ?? ""}
                fill unoptimized sizes="56px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="h-14 w-14 shrink-0 rounded-xl border border-[#dfe4dc] bg-[#edf1e9]" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-[#172117]">
              {quote.product?.name ?? "Unknown product"}
            </p>
            <p className="mt-0.5 text-xs text-[#718071]">
              SKU {quote.product?.sku ?? "—"} · Qty {quote.quantity}
            </p>
            <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLES[quote.status]}`}>
              {statusLabel(quote.status)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#9aaa9a] hover:bg-[#f0f3ed] hover:text-[#172117]"
            aria-label="Close panel"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Customer */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Customer</h3>
            <dl className="mt-3 grid grid-cols-[80px_1fr] gap-y-2 text-sm">
              <dt className="text-[#9aaa9a]">Name</dt>
              <dd className="font-semibold">{quote.customerName}</dd>
              <dt className="text-[#9aaa9a]">Email</dt>
              <dd>
                <a href={`mailto:${quote.customerEmail}?subject=Re: Quote for ${quote.product?.name ?? "your enquiry"}`}
                  className="font-semibold text-[#173f35] underline underline-offset-2 break-all">
                  {quote.customerEmail}
                </a>
              </dd>
              {quote.customerPhone && (
                <>
                  <dt className="text-[#9aaa9a]">Phone</dt>
                  <dd>{quote.customerPhone}</dd>
                </>
              )}
              <dt className="text-[#9aaa9a]">Date</dt>
              <dd className="text-[#536154]">
                {new Date(quote.createdAt).toLocaleString("en-KE", {
                  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                })}
              </dd>
            </dl>
          </section>

          {/* Message */}
          {quote.message && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Message</h3>
              <p className="mt-2 whitespace-pre-line rounded-xl bg-[#f7f8f4] p-3 text-sm text-[#536154]">
                {quote.message}
              </p>
            </section>
          )}

          {/* Status */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">Status</h3>
            <div className="mt-2 flex gap-2">
              {(["PENDING", "REPLIED", "CLOSED"] as QuoteStatus[]).map((s) => (
                <button key={s} type="button" disabled={busy || quote.status === s}
                  onClick={() => void updateStatus(s)}
                  className={[
                    "rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:cursor-default",
                    quote.status === s
                      ? `${STATUS_STYLES[s]} border-transparent`
                      : "border-[#dfe4dc] text-[#536154] hover:border-[#173f35] disabled:opacity-50",
                  ].join(" ")}>
                  {statusLabel(s)}
                </button>
              ))}
            </div>
          </section>

          {/* Internal note */}
          <section>
            <label htmlFor="drawer-note" className="text-xs font-bold uppercase tracking-[.1em] text-[#718071]">
              Internal note
            </label>
            <textarea id="drawer-note" rows={4} value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add an internal note…"
              className="mt-2 w-full resize-y rounded-xl border border-[#dfe4dc] px-3 py-2 text-sm outline-none focus:border-[#173f35]"
            />
            <button type="button" disabled={busy} onClick={() => void saveNote()}
              className="mt-2 rounded-full border border-[#173f35] px-3 py-1.5 text-xs font-bold text-[#173f35] transition hover:bg-[#f4f8f3] disabled:opacity-60">
              {noteSaved ? "Saved ✓" : busy ? "Saving…" : "Save note"}
            </button>
          </section>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#edf0ea] px-6 py-4">
          <a href={`mailto:${quote.customerEmail}?subject=Re: Quote for ${quote.product?.name ?? "your enquiry"}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#173f35] px-4 py-2 text-xs font-bold text-white hover:bg-[#245b4d]">
            <Mail size={13} />
            Reply by email
          </a>
          {quote.product?.slug && (
            <a href={`/products/${encodeURIComponent(quote.product.slug)}`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dfe4dc] px-4 py-2 text-xs font-bold text-[#536154] hover:border-[#173f35] hover:text-[#173f35]">
              <ExternalLink size={13} />
              View product
            </a>
          )}
          <button type="button" disabled={busy} onClick={() => void deleteQuote()}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-60">
            <Trash2 size={13} />
            Delete
          </button>
        </div>
      </aside>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function AdminQuoteRequestsPage() {
  const [quotes, setQuotes]       = useState<QuoteRequest[]>([]);
  const [total, setTotal]         = useState(0);
  const [loading, setLoading]     = useState(true);
  const [notice, setNotice]       = useState("");
  const [selected, setSelected]   = useState<QuoteRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | "ALL">("ALL");
  const [skip, setSkip]           = useState(0);
  const [search, setSearch]       = useState("");
  // committed search is what was last sent to the server
  const [committedSearch, setCommittedSearch] = useState("");
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (q: string, status: QuoteStatus | "ALL", offset: number) => {
    setLoading(true);
    setNotice("");
    try {
      const params = new URLSearchParams({ take: String(PAGE_SIZE), skip: String(offset) });
      if (q.trim()) params.set("q", q.trim());
      if (status !== "ALL") params.set("status", status);
      const res = await adminFetch(`${API_V1}/quote-requests?${params.toString()}`);
      if (!res.ok) throw new Error("Could not load quote requests.");
      const data = (await res.json()) as ApiResponse | QuoteRequest[];
      // Handle both old array format (pre-deploy) and new paginated object format
      if (Array.isArray(data)) {
        setQuotes(data);
        setTotal(data.length);
      } else {
        setQuotes(data.items ?? []);
        setTotal(data.total ?? 0);
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load quote requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload when committed search, status filter, or page changes
  useEffect(() => { void load(committedSearch, statusFilter, skip); }, [load, committedSearch, statusFilter, skip]);

  // Debounce the search input — commit after 350 ms of inactivity
  function handleSearch(value: string) {
    setSearch(value);
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => {
      setCommittedSearch(value);
      setSkip(0);
    }, 350);
  }

  function handleStatusFilter(value: QuoteStatus | "ALL") {
    setStatusFilter(value);
    setSkip(0);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.floor(skip / PAGE_SIZE) + 1;
  // pending count is accurate only for the current page — show it only when no filters are active
  const showPendingBadge = statusFilter === "ALL" && !committedSearch.trim();
  const pendingOnPage = quotes.filter((q) => q.status === "PENDING").length;

  const columns: ColumnDef<QuoteRequest>[] = useMemo(() => [
    {
      id: "product",
      header: "Product",
      enableSorting: false,
      accessorFn: (row) => row.product?.name ?? "",
      cell: ({ row }) => {
        const img = row.original.product?.images?.[0];
        return (
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#dfe4dc] bg-[#edf1e9]">
              {img ? (
                <Image src={mediaUrl(img.url)} alt={img.altText ?? row.original.product?.name ?? ""} fill unoptimized sizes="40px" className="object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center text-[9px] font-bold text-[#9aaa9a]">—</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#172117]">{row.original.product?.name ?? "—"}</p>
              <p className="text-xs text-[#9aaa9a]">{row.original.product?.sku ?? ""}</p>
            </div>
          </div>
        );
      },
    },
    {
      id: "customer",
      header: "Customer",
      enableSorting: false,
      accessorFn: (row) => `${row.customerName} ${row.customerEmail}`,
      cell: ({ row }) => (
        <div>
          <p className="font-semibold">{row.original.customerName}</p>
          <p className="text-xs text-[#718071]">{row.original.customerEmail}</p>
          {row.original.customerPhone && (
            <p className="text-xs text-[#9aaa9a]">{row.original.customerPhone}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: "quantity",
      header: "Qty",
      cell: (info) => <span className="font-bold">{info.getValue<number>()}</span>,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: (info) => {
        const s = info.getValue<QuoteStatus>();
        return (
          <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[s]}`}>
            {statusLabel(s)}
          </span>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm text-[#536154]">
          {new Date(row.original.createdAt).toLocaleDateString("en-KE", {
            day: "numeric", month: "short", year: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setSelected(row.original)}
          className="rounded-full border border-[#dfe4dc] px-3 py-1.5 text-xs font-semibold text-[#536154] hover:border-[#173f35] hover:text-[#173f35]"
        >
          View
        </button>
      ),
    },
  ], []);

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      {/* Header */}
      <p className="text-sm font-bold text-[#718071]">Sales enquiries</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            Quote requests
            {showPendingBadge && pendingOnPage > 0 && (
              <span className="ml-3 inline-block rounded-full bg-[#fff9eb] px-3 py-1 text-base font-bold text-[#765b24]">
                {pendingOnPage} pending this page
              </span>
            )}
            {statusFilter === "PENDING" && total > 0 && (
              <span className="ml-3 inline-block rounded-full bg-[#fff9eb] px-3 py-1 text-base font-bold text-[#765b24]">
                {total.toLocaleString()} pending
              </span>
            )}
          </h1>
          <p className="mt-2 text-sm text-[#718071]">
            {total > 0 ? `${total.toLocaleString()} total request${total !== 1 ? "s" : ""}` : "Customers requesting pricing on quote-only products."}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search customer, product, SKU…"
            className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#173f35] w-72"
          />
          <label className="text-sm font-semibold">
            Status
            <select
              value={statusFilter}
              onChange={(e) => handleStatusFilter(e.target.value as QuoteStatus | "ALL")}
              className="ml-2 rounded-xl border border-[#dfe4dc] bg-white px-3 py-2.5 text-sm font-normal"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="REPLIED">Replied</option>
              <option value="CLOSED">Closed</option>
            </select>
          </label>
        </div>
      </div>

      {notice && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {notice}
        </p>
      )}

      {/* Table */}
      <div className={`mt-6 rounded-2xl border border-[#dfe4dc] bg-white transition-opacity ${loading ? "opacity-60" : ""}`}>
        <DataTable
          columns={columns}
          data={quotes}
          pageSize={PAGE_SIZE}
          emptyMessage={loading ? "Loading…" : "No quote requests match this filter."}
          hideSearch
          hidePagination
        />
      </div>

      {/* Server-side pagination */}
      {total > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between gap-4 text-sm text-[#718071]">
          <span>
            Page {currentPage} of {totalPages} · {total.toLocaleString()} total
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={skip === 0 || loading}
              onClick={() => setSkip((s) => Math.max(0, s - PAGE_SIZE))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#dfe4dc] px-3 py-2 font-semibold disabled:opacity-40 hover:border-[#173f35]"
            >
              <ChevronLeft size={15} /> Previous
            </button>
            <button
              type="button"
              disabled={skip + PAGE_SIZE >= total || loading}
              onClick={() => setSkip((s) => s + PAGE_SIZE)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#dfe4dc] px-3 py-2 font-semibold disabled:opacity-40 hover:border-[#173f35]"
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Detail drawer */}
      {selected && (
        <QuoteDrawer
          quote={selected}
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setQuotes((prev) => prev.map((q) => q.id === updated.id ? updated : q));
            setSelected(updated);
          }}
          onDeleted={(id) => {
            setQuotes((prev) => prev.filter((q) => q.id !== id));
            setTotal((t) => t - 1);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}
