"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ShoppingCart } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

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
  _count: { items: number };
};

const statuses: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
];

function customerName(order: Order) {
  if (!order.customer) return "Guest checkout";
  const name = [order.customer.firstName, order.customer.lastName].filter(Boolean).join(" ");
  return name || order.customer.user.email;
}

function formatCurrency(value: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(Number(value));
}

export default function OrdersAdminPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      try {
        const response = await fetch(`${API_V1}/orders`, { headers: adminHeaders(false) });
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
    return () => {
      active = false;
    };
  }, []);

  const filteredOrders = useMemo(
    () => statusFilter === "ALL" ? orders : orders.filter((order) => order.status === statusFilter),
    [orders, statusFilter],
  );

  const columns: ColumnDef<Order>[] = [
    {
      accessorKey: "orderNumber",
      header: "Order",
      cell: ({ row }) => <span className="font-bold">{row.original.orderNumber}</span>,
    },
    {
      id: "customer",
      header: "Customer",
      accessorFn: customerName,
      cell: ({ row }) => (
        <div>
          <p className="font-semibold">{customerName(row.original)}</p>
          <p className="text-xs text-[#718071]">{row.original.customer?.user.email ?? "No account email"}</p>
        </div>
      ),
    },
    { accessorKey: "status", header: "Status" },
    {
      id: "items",
      header: "Items",
      accessorFn: (row) => row._count.items,
    },
    {
      id: "total",
      header: "Total",
      accessorFn: (row) => Number(row.payableTotal),
      cell: ({ row }) => formatCurrency(row.original.payableTotal, row.original.currency),
    },
    {
      accessorKey: "createdAt",
      header: "Placed",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => new Date(row.original.createdAt).toLocaleDateString(),
    },
    {
      id: "actions",
      header: "Actions",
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
          <p className="mt-2 text-sm text-[#718071]">Review orders and manage their fulfillment status.</p>
        </div>
        <label className="text-sm font-semibold">
          Filter by status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as OrderStatus | "ALL")}
            className="ml-3 rounded-xl border border-[#dfe4dc] bg-white px-3 py-2.5"
          >
            <option value="ALL">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
          </select>
        </label>
      </div>

      {notice && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading orders…</p>
      ) : (
        <section className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={filteredOrders}
            searchPlaceholder="Search order number or customer"
            pageSize={10}
            emptyMessage={orders.length ? "No orders match this status." : "No orders have been placed yet."}
          />
        </section>
      )}
      {!loading && orders.length === 0 && !notice && (
        <p className="mt-4 flex items-center gap-2 text-xs text-[#718071]">
          <ShoppingCart size={15} /> Orders appear here after checkout is enabled.
        </p>
      )}
    </div>
  );
}
