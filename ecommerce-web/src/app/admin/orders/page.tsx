"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ShoppingCart } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";
import { API_V1, mediaUrl } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAYMENT_CONFIRMED"
  | "PROCESSING"
  | "READY_FOR_DISPATCH"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURNED"
  | "REFUNDED";

type OrderItem = {
  id: string;
  name: string;
  quantity: number;
  product: { images: { url: string; altText: string | null }[] } | null;
};

type Order = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  payableTotal: string;
  currency: string;
  createdAt: string;
  customer: {
    firstName: string | null;
    lastName: string | null;
    user: { email: string; phone: string | null };
  } | null;
  items: OrderItem[];
  _count: { items: number };
};

const STATUS_COLOURS: Record<OrderStatus, string> = {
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

const statuses: OrderStatus[] = [
  "PENDING_PAYMENT","PAYMENT_CONFIRMED","PROCESSING","READY_FOR_DISPATCH",
  "SHIPPED","OUT_FOR_DELIVERY","DELIVERED","CANCELLED",
  "RETURN_REQUESTED","RETURNED","REFUNDED",
];

function customerName(order: Order) {
  if (!order.customer) return "Guest checkout";
  const name = [order.customer.firstName, order.customer.lastName].filter(Boolean).join(" ");
  return name || order.customer.user.email;
}

function formatCurrency(value: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value));
}

/** Stacked product image thumbnails + first item name + overflow count */
function ProductsCell({ items, totalCount }: { items: OrderItem[]; totalCount: number }) {
  const previews = items.slice(0, 3);
  const overflow = totalCount - previews.length;
  const firstName = items[0]?.name ?? "";
  const totalQty  = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="flex items-center gap-2">
      {/* image stack */}
      <div className="flex shrink-0 items-center -space-x-2">
        {previews.map((item, idx) => {
          const img = item.product?.images?.[0];
          return (
            <div
              key={item.id}
              className="relative h-15 w-25 overflow-hidden rounded-sm border-2 border-white bg-[#edf1e9] shadow-sm"
              style={{ zIndex: previews.length - idx }}
            >
              {img ? (
                <Image
                  src={mediaUrl(img.url)}
                  alt={img.altText ?? item.name}
                  fill
                  unoptimized
                  sizes="36px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-[9px] font-bold text-[#9aaa9a]">
                  —
                </span>
              )}
            </div>
          );
        })}
        {overflow > 0 && (
          <div
            className="relative z-0 grid h-9 w-9 place-items-center rounded-lg border-2 border-white bg-[#edf1e9] text-[9px] font-bold text-[#718071] shadow-sm"
          >
            +{overflow}
          </div>
        )}
      </div>

      {/* name + qty */}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight text-[#172117]" title={firstName}>
          {firstName}
          {totalCount > 1 && (
            <span className="ml-1 font-normal text-[#718071]">+{totalCount - 1} more</span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-[#9aaa9a]">
          {totalQty} unit{totalQty !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}

export default function OrdersAdminPage() {
  const router = useRouter();
  const [orders, setOrders]           = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [loading, setLoading]         = useState(true);
  const [notice, setNotice]           = useState("");

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      try {
        const response = await adminFetch(`${API_V1}/orders`);
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load orders.");
        }
        const result = await response.json() as Order[];
        if (active) setOrders(Array.isArray(result) ? result : []);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load orders.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadOrders();
    return () => { active = false; };
  }, []);

  const filteredOrders = useMemo(
    () => statusFilter === "ALL" ? orders : orders.filter((o) => o.status === statusFilter),
    [orders, statusFilter],
  );

  const columns: ColumnDef<Order>[] = [
    {
      id: "products",
      header: "Items",
      enableSorting: false,
      accessorFn: (row) => row.items[0]?.name ?? "",
      cell: ({ row }) => (
        <ProductsCell items={row.original.items} totalCount={row.original._count.items} />
      ),
    },
    {
      id: "customer",
      header: "Customer",
      accessorFn: customerName,
      cell: ({ row }) => (
        <div>
          <p className="font-semibold leading-tight">{customerName(row.original)}</p>
          <p className="mt-0.5 text-xs text-[#718071]">
            {row.original.customer?.user.email ?? "—"}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span
          className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLOURS[row.original.status] ?? "bg-[#edf1e9] text-[#536154]"}`}
        >
          {row.original.status.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      id: "total",
      header: "Total",
      accessorFn: (row) => Number(row.payableTotal),
      cell: ({ row }) => (
        <span className="font-bold text-[#173f35]">
          {formatCurrency(row.original.payableTotal, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-[#536154]">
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
        <RowActions
          label={`Actions for order ${row.original.orderNumber}`}
          actions={[
            {
              label: "View order",
              icon: <Eye size={16} />,
              onClick: () => router.push(`/admin/orders/${row.original.id}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Sales</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Orders</h1>
          <p className="mt-2 text-sm text-[#718071]">
            Review orders and manage their fulfillment status.
          </p>
        </div>
        <label className="text-sm font-semibold">
          Filter by status
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | "ALL")}
            className="ml-3 rounded-xl border border-[#dfe4dc] bg-white px-3 py-2.5 text-sm font-normal"
          >
            <option value="ALL">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
        </label>
      </div>

      {notice && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="mt-6 space-y-2">
          {[1,2,3,4].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-2xl bg-[#edf1e9]" />
          ))}
        </div>
      ) : (
        <section className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={filteredOrders}
            searchPlaceholder="Search order number, customer or product"
            pageSize={15}
            emptyMessage={
              orders.length
                ? "No orders match this filter."
                : "No orders have been placed yet."
            }
          />
        </section>
      )}

      {!loading && orders.length === 0 && !notice && (
        <p className="mt-4 flex items-center gap-2 text-xs text-[#718071]">
          <ShoppingCart size={15} aria-hidden="true" />
          Orders appear here after the first checkout.
        </p>
      )}
    </div>
  );
}
