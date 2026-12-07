"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreVertical,
  Search,
  Trash2,
} from "lucide-react";
import Swal from "sweetalert2";
import { mediaUrl } from "@/lib/api";
import type { CustomerOrder } from "@/lib/auth-dal";

type Props = { orders: CustomerOrder[] };

type SortKey = "createdAt" | "orderNumber" | "status" | "payableTotal";
type SortDir = "asc" | "desc";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

const STATUS_COLOURS: Record<string, string> = {
  PENDING_PAYMENT:   "bg-[#fff9eb] text-[#765b24]",
  PAYMENT_CONFIRMED: "bg-[#e3f3e6] text-[#245b38]",
  PROCESSING:        "bg-[#e8f0fb] text-[#2b4fb0]",
  SHIPPED:           "bg-[#edf1e9] text-[#315a43]",
  DELIVERED:         "bg-[#e3f3e6] text-[#245b38]",
  CANCELLED:         "bg-red-50 text-red-700",
  REFUNDED:          "bg-[#fdf2fb] text-[#7a2b7a]",
};

function statusClass(status: string) {
  return STATUS_COLOURS[status] ?? "bg-[#edf1e9] text-[#536154]";
}

function formatMoney(amount: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function OrdersTable({ orders }: Props) {
  const router = useRouter();

  // ── Search + sort + pagination state ──
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // ── Action dropdown ──
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Filter ──
  const filtered = orders.filter((o) => {
    const q = query.toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.status.toLowerCase().includes(q) ||
      (o.items ?? []).some((i) => i.name.toLowerCase().includes(q))
    );
  });

  // ── Sort ──
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortKey === "createdAt") cmp = a.createdAt.localeCompare(b.createdAt);
    else if (sortKey === "orderNumber") cmp = a.orderNumber.localeCompare(b.orderNumber);
    else if (sortKey === "status") cmp = a.status.localeCompare(b.status);
    else if (sortKey === "payableTotal") cmp = Number(a.payableTotal) - Number(b.payableTotal);
    return sortDir === "asc" ? cmp : -cmp;
  });

  // ── Paginate ──
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageStart = (page - 1) * pageSize;
  const paged = sorted.slice(pageStart, pageStart + pageSize);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  }

  function SortButton({ col }: { col: SortKey }) {
    return (
      <button
        type="button"
        onClick={() => toggleSort(col)}
        className="inline-flex items-center gap-1 hover:text-[#173f35]"
      >
        <ArrowUpDown
          size={13}
          className={sortKey === col ? "text-[#173f35]" : "text-[#9aaa9a]"}
        />
      </button>
    );
  }

  async function handleDelete(order: CustomerOrder) {
    setOpenMenuId(null);
    const result = await Swal.fire({
      title: "Delete order?",
      html: `Remove order <strong>${order.orderNumber}</strong> from your history? This cannot be undone.`,
      icon: "warning",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      customClass: {
        popup: "rounded-2xl font-sans text-[#172117]",
        confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
        cancelButton: "rounded-full px-6 py-2.5 text-sm font-bold",
      },
    });
    if (!result.isConfirmed) return;
    // Note: customer order deletion is not implemented on the API — show info
    void Swal.fire({
      icon: "info",
      title: "Not available",
      text: "Order deletion is not available. Contact support if you need help with this order.",
      confirmButtonColor: "#173f35",
      customClass: {
        popup: "rounded-2xl font-sans",
        confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
      },
    });
  }

  return (
    <div className="rounded-[24px] border border-[#dfe4dc] bg-white">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f3ee] px-5 py-4">
        {/* Search */}
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-[#dfe4dc] bg-[#f8faf7] px-3 py-2 focus-within:border-[#173f35]">
          <Search size={15} className="shrink-0 text-[#9aaa9a]" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Search orders, items…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[#9aaa9a]"
          />
        </div>

        {/* Page size */}
        <div className="flex items-center gap-2 text-xs text-[#718071]">
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="rounded-lg border border-[#dfe4dc] bg-white px-2 py-1.5 text-xs outline-none focus:border-[#173f35]"
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span>entries</span>
        </div>
      </div>

      {/* ── Table ── */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#f0f3ee] bg-[#f8faf7] text-left text-xs font-bold uppercase tracking-[.1em] text-[#718071]">
              <th className="px-5 py-3">Items</th>
              <th className="px-4 py-3 whitespace-nowrap">
                Order <SortButton col="orderNumber" />
              </th>
              <th className="px-4 py-3 whitespace-nowrap">
                Date <SortButton col="createdAt" />
              </th>
              <th className="px-4 py-3 whitespace-nowrap">
                Status <SortButton col="status" />
              </th>
              <th className="px-4 py-3 whitespace-nowrap text-right">
                Total <SortButton col="payableTotal" />
              </th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0f3ee]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#718071]">
                  No orders match your search.
                </td>
              </tr>
            ) : (
              paged.map((order) => {
                const previewImages = (order.items ?? [])
                  .map((i) => i.product?.images?.[0])
                  .filter(Boolean)
                  .slice(0, 3);

                return (
                  <tr
                    key={order.id}
                    className="group transition-colors hover:bg-[#f8faf7]"
                  >
                    {/* Product image stack */}
                    <td className="px-5 py-3">
                      <div className="flex items-center -space-x-2">
                        {previewImages.length > 0 ? (
                          previewImages.map((img, idx) => (
                            <div
                              key={idx}
                              className="relative h-10 w-10 overflow-hidden rounded-lg border-2 border-white bg-[#edf1e9] shadow-sm"
                              style={{ zIndex: previewImages.length - idx }}
                            >
                              <Image
                                src={mediaUrl(img!.url)}
                                alt={order.items?.[idx]?.name ?? "Product"}
                                fill
                                unoptimized
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                          ))
                        ) : (
                          <div className="grid h-10 w-10 place-items-center rounded-lg border border-[#dfe4dc] bg-[#edf1e9] text-xs text-[#718071]">
                            —
                          </div>
                        )}
                        {order._count.items > 3 && (
                          <div className="relative z-0 grid h-10 w-10 place-items-center rounded-lg border-2 border-white bg-[#edf1e9] text-[10px] font-bold text-[#718071] shadow-sm">
                            +{order._count.items - 3}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Order number */}
                    <td className="px-4 py-3">
                      <Link
                        href={`/account/orders/${order.id}`}
                        className="font-bold text-[#173f35] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="mt-0.5 text-xs text-[#9aaa9a]">
                        {order._count.items} item{order._count.items !== 1 ? "s" : ""}
                      </p>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 whitespace-nowrap text-[#536154]">
                      {new Date(order.createdAt).toLocaleDateString("en-KE", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(order.status)}`}
                      >
                        {order.status.replace(/_/g, " ")}
                      </span>
                    </td>

                    {/* Total */}
                    <td className="px-4 py-3 text-right font-bold text-[#173f35]">
                      {formatMoney(order.payableTotal, order.currency)}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-center">
                      <div className="relative inline-block" ref={openMenuId === order.id ? menuRef : null}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId(openMenuId === order.id ? null : order.id)
                          }
                          aria-label="Order actions"
                          className="grid h-8 w-8 place-items-center rounded-full text-[#718071] transition hover:bg-[#edf1e9] hover:text-[#173f35]"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {openMenuId === order.id && (
                          <div className="absolute right-0 top-9 z-30 min-w-[140px] overflow-hidden rounded-xl border border-[#dfe4dc] bg-white shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                router.push(`/account/orders/${order.id}`);
                              }}
                              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#172117] hover:bg-[#f4f8f3]"
                            >
                              <Eye size={14} className="text-[#173f35]" />
                              View order
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(order)}
                              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination footer ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f3ee] px-5 py-4 text-xs text-[#718071]">
        <span>
          Showing {sorted.length === 0 ? 0 : pageStart + 1}–{Math.min(pageStart + pageSize, sorted.length)} of {sorted.length} order{sorted.length !== 1 ? "s" : ""}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#dfe4dc] transition hover:border-[#173f35] disabled:opacity-40"
          >
            <ChevronLeft size={15} />
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
            .reduce<(number | "…")[]>((acc, p, i, arr) => {
              if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push("…");
              acc.push(p);
              return acc;
            }, [])
            .map((p, i) =>
              p === "…" ? (
                <span key={`ellipsis-${i}`} className="px-1 text-[#9aaa9a]">…</span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p as number)}
                  className={`grid h-8 w-8 place-items-center rounded-lg border text-xs font-bold transition ${
                    page === p
                      ? "border-[#173f35] bg-[#173f35] text-white"
                      : "border-[#dfe4dc] hover:border-[#173f35] text-[#536154]"
                  }`}
                >
                  {p}
                </button>
              ),
            )}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#dfe4dc] transition hover:border-[#173f35] disabled:opacity-40"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
