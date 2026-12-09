"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Eye, Pencil, UserX } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { API_V1, mediaUrl } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

type OrderItem = {
  id: string;
  name: string;
  quantity: number;
  product: { images: { url: string; altText: string | null }[] } | null;
};

type CustomerOrder = {
  id: string;
  orderNumber: string;
  status: string;
  payableTotal: string;
  currency: string;
  createdAt: string;
  items?: OrderItem[];
  _count?: { items: number };
};

/** One row per order — shows first item if available, otherwise the order number. */
type OrderRow = {
  orderId: string;
  orderNumber: string;
  status: string;
  payableTotal: string;
  currency: string;
  createdAt: string;
  firstItemName: string | null;
  firstItemImage: { url: string; altText: string | null } | null;
  totalQty: number;
  itemCount: number;
};

type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  user: { email: string; phone: string | null; status: string; createdAt: string; deletedAt: string | null };
  addresses: Array<{
    id: string; type: string; recipient: string; phone: string;
    line1: string; line2: string | null; county: string; town: string;
    estate: string | null; postalCode: string | null; isDefault: boolean;
  }>;
  orders: CustomerOrder[];
};

const STATUS_COLOURS: Record<string, string> = {
  PENDING_PAYMENT:   "bg-[#fff9eb] text-[#765b24]",
  PAYMENT_CONFIRMED: "bg-[#e3f3e6] text-[#245b38]",
  PROCESSING:        "bg-[#e8f0fb] text-[#2b4fb0]",
  READY_FOR_DISPATCH:"bg-[#edf1e9] text-[#315a43]",
  SHIPPED:           "bg-[#edf1e9] text-[#315a43]",
  OUT_FOR_DELIVERY:  "bg-[#e8f0fb] text-[#2b4fb0]",
  DELIVERED:         "bg-[#e3f3e6] text-[#245b38]",
  CANCELLED:         "bg-red-50 text-red-700",
  RETURN_REQUESTED:  "bg-[#fff9eb] text-[#765b24]",
  RETURNED:          "bg-[#fdf2fb] text-[#7a2b7a]",
  REFUNDED:          "bg-[#fdf2fb] text-[#7a2b7a]",
};

function fmt(value: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value));
}

/** One row per order — uses the first item's image/name if items are present. */
function flattenOrders(orders: CustomerOrder[]): OrderRow[] {
  return orders.map((order) => {
    const items    = order.items ?? [];
    const first    = items[0] ?? null;
    const totalQty = items.reduce((s, i) => s + i.quantity, 0);
    return {
      orderId:        order.id,
      orderNumber:    order.orderNumber,
      status:         order.status,
      payableTotal:   order.payableTotal,
      currency:       order.currency,
      createdAt:      order.createdAt,
      firstItemName:  first?.name ?? null,
      firstItemImage: first?.product?.images?.[0] ?? null,
      totalQty,
      itemCount:      order._count?.items ?? items.length,
    };
  });
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router  = useRouter();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading]   = useState(true);
  const [notice, setNotice]     = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await adminFetch(`${API_V1}/customers/${id}`);
        if (!res.ok) {
          const d = (await res.json()) as { message?: string | string[] };
          throw new Error(Array.isArray(d.message) ? d.message.join(", ") : (d.message ?? "Could not load customer."));
        }
        if (active) setCustomer((await res.json()) as Customer);
      } catch (e) {
        if (active) setNotice(e instanceof Error ? e.message : "Could not load customer.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [id]);

  const orderRows = useMemo(() => flattenOrders(customer?.orders ?? []), [customer]);

  const orderColumns: ColumnDef<OrderRow>[] = useMemo(() => [
    {
      id: "product",
      header: "Product",
      enableSorting: false,
      accessorFn: (row) => row.firstItemName,
      cell: ({ row }) => {
        const img = row.original.firstItemImage;
        return (
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#edf0ea] bg-[#edf1e9]">
              {img ? (
                <Image src={mediaUrl(img.url)} alt={img.altText ?? row.original.firstItemName ?? ""} fill unoptimized sizes="40px" className="object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center text-[10px] font-bold text-[#9aaa9a]">—</span>
              )}
            </div>
            <span className="truncate text-sm font-semibold text-[#172117]" title={row.original.firstItemName ?? undefined}>
              {row.original.firstItemName}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm text-[#536154]">
          {new Date(row.original.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLOURS[row.original.status] ?? "bg-[#edf1e9] text-[#536154]"}`}>
          {row.original.status.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      accessorKey: "itemQty",
      header: "Qty",
      cell: ({ row }) => (
        <span className="font-semibold text-[#172117]">{row.original.totalQty}</span>
      ),
    },
    {
      id: "total",
      header: "Total",
      accessorFn: (row) => Number(row.payableTotal),
      cell: ({ row }) => (
        <span className="font-bold text-[#173f35]">
          {fmt(row.original.payableTotal, row.original.currency)}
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
          onClick={() => router.push(`/admin/orders/${row.original.orderId}`)}
          aria-label={`View order ${row.original.orderNumber}`}
          className="grid h-8 w-8 place-items-center rounded-full text-[#718071] transition hover:bg-[#edf1e9] hover:text-[#173f35]"
        >
          <Eye size={15} aria-hidden="true" />
        </button>
      ),
    },
  ], [router]);

  const name = customer
    ? [customer.firstName, customer.lastName].filter(Boolean).join(" ") || customer.user.email
    : "Customer";

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 lg:px-8">
      <Link href="/admin/customers" className="text-sm font-semibold text-[#536154] hover:underline">
        ← Back to customers
      </Link>

      {loading ? (
        <div className="mt-6 space-y-3">
          {[1, 2].map((n) => <div key={n} className="h-24 animate-pulse rounded-2xl bg-[#edf1e9]" />)}
        </div>
      ) : !customer ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {notice || "Customer not found."}
        </p>
      ) : (
        <>
          {/* ── Header ── */}
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#718071]">Customer profile</p>
              <h1 className="mt-1 text-3xl font-bold">{name}</h1>
              <p className="mt-2 text-sm text-[#718071]">
                Joined {new Date(customer.user.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/admin/customers/${id}/edit`}
                className="flex items-center gap-2 rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold"
              >
                <Pencil size={16} /> Edit customer
              </Link>
              {customer.user.status === "ACTIVE" && (
                <Link
                  href={`/admin/customers/${id}/deactivate`}
                  className="flex items-center gap-2 rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white"
                >
                  <UserX size={16} /> Deactivate
                </Link>
              )}
            </div>
          </div>

          {/* ── Account + Addresses ── */}
          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Account</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-bold uppercase text-[#718071]">Email</dt>
                  <dd className="mt-1 break-all">{customer.user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase text-[#718071]">Phone</dt>
                  <dd className="mt-1">{customer.user.phone || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase text-[#718071]">Status</dt>
                  <dd className="mt-1">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${customer.user.status === "ACTIVE" ? "bg-[#e3f3e6] text-[#245b38]" : "bg-red-50 text-red-700"}`}>
                      {customer.user.status}
                    </span>
                  </dd>
                </div>
                {customer.user.deletedAt && (
                  <div>
                    <dt className="text-xs font-bold uppercase text-[#718071]">Deactivated</dt>
                    <dd className="mt-1">{new Date(customer.user.deletedAt).toLocaleDateString()}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 lg:col-span-2">
              <h2 className="text-lg font-bold">Addresses</h2>
              {customer.addresses.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {customer.addresses.map((addr) => (
                    <article key={addr.id} className="rounded-xl border border-[#edf0ea] p-4 text-sm leading-6">
                      <p className="font-bold">{addr.type}{addr.isDefault ? " · Default" : ""}</p>
                      <p className="mt-1">{addr.recipient}</p>
                      <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}</p>
                      <p>{[addr.estate, addr.town, addr.county, addr.postalCode].filter(Boolean).join(", ")}</p>
                      <p className="text-[#718071]">{addr.phone}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-[#718071]">No saved addresses.</p>
              )}
            </section>
          </div>

          {/* ── Orders DataTable ── */}
          <section className="mt-5 overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
            <div className="flex items-center justify-between border-b border-[#edf0ea] px-5 py-4">
              <h2 className="text-lg font-bold">
                Orders
                {customer.orders.length > 0 && (
                  <span className="ml-2 rounded-full bg-[#edf1e9] px-2.5 py-0.5 text-sm font-bold text-[#315a43]">
                    {customer.orders.length}
                  </span>
                )}
              </h2>
            </div>
            {orderRows.length ? (
              <DataTable
                columns={orderColumns}
                data={orderRows}
                searchPlaceholder="Search products, status…"
                pageSize={10}
                emptyMessage="No orders match your search."
              />
            ) : (
              <p className="px-5 py-6 text-sm text-[#718071]">This customer has not placed any orders.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
