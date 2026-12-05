"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ReceiptText } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type PaymentStatus =
  | "INITIATED"
  | "PENDING"
  | "PROCESSING"
  | "SUCCESSFUL"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED"
  | "REFUND_PENDING"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

type Payment = {
  id: string;
  reference: string;
  providerReference: string | null;
  channel: string | null;
  amount: string;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    customer: {
      firstName: string | null;
      lastName: string | null;
      user: { email: string };
    } | null;
  };
  _count: { attempts: number; webhooks: number; refunds: number };
};

const statuses: PaymentStatus[] = [
  "INITIATED",
  "PENDING",
  "PROCESSING",
  "SUCCESSFUL",
  "FAILED",
  "CANCELLED",
  "EXPIRED",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
];

function customerName(payment: Payment) {
  if (!payment.order.customer) return "Guest checkout";
  return [payment.order.customer.firstName, payment.order.customer.lastName].filter(Boolean).join(" ")
    || payment.order.customer.user.email;
}

function amount(value: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(Number(value));
}

export default function PaymentsAdminPage() {
  const router = useRouter();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "ALL">("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPayments() {
      try {
        const response = await fetch(`${API_V1}/payments`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load payments.");
        }
        const result = await response.json() as Payment[];
        if (!Array.isArray(result)) throw new Error("The payments API returned an unexpected response.");
        if (active) setPayments(result);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load payments.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPayments();
    return () => {
      active = false;
    };
  }, []);

  const channels = useMemo(
    () => Array.from(new Set(payments.map((payment) => payment.channel).filter((channel): channel is string => Boolean(channel)))).sort(),
    [payments],
  );
  const filteredPayments = useMemo(
    () => payments.filter((payment) =>
      (statusFilter === "ALL" || payment.status === statusFilter)
      && (channelFilter === "ALL" || payment.channel === channelFilter),
    ),
    [payments, statusFilter, channelFilter],
  );
  const successfulCount = payments.filter((payment) => payment.status === "SUCCESSFUL").length;
  const refundCount = payments.filter((payment) =>
    payment.status === "REFUND_PENDING"
    || payment.status === "PARTIALLY_REFUNDED"
    || payment.status === "REFUNDED",
  ).length;

  const columns: ColumnDef<Payment>[] = [
    {
      accessorKey: "reference",
      header: "Reference",
      accessorFn: (row) => [row.reference, row.providerReference].filter(Boolean).join(" "),
      cell: ({ row }) => (
        <div>
          <p className="font-bold">{row.original.reference}</p>
          {row.original.providerReference && <p className="text-xs text-[#718071]">{row.original.providerReference}</p>}
        </div>
      ),
    },
    {
      id: "order",
      header: "Order",
      accessorFn: (row) => row.order.orderNumber,
      cell: ({ row }) => <span className="font-semibold">{row.original.order.orderNumber}</span>,
    },
    {
      id: "customer",
      header: "Customer",
      accessorFn: (row) => [customerName(row), row.order.customer?.user.email].filter(Boolean).join(" "),
      cell: ({ row }) => (
        <div>
          <p className="font-semibold">{customerName(row.original)}</p>
          <p className="text-xs text-[#718071]">{row.original.order.customer?.user.email ?? "No account email"}</p>
        </div>
      ),
    },
    { accessorKey: "channel", header: "Channel", cell: ({ row }) => row.original.channel ?? "—" },
    {
      accessorKey: "amount",
      header: "Amount",
      accessorFn: (row) => Number(row.amount),
      cell: ({ row }) => amount(row.original.amount, row.original.currency),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className="rounded-full bg-[#edf1e9] px-2.5 py-1 text-xs font-bold">
          {row.original.status.replaceAll("_", " ")}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => new Date(row.original.createdAt).toLocaleDateString(),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          label={`Actions for payment ${row.original.reference}`}
          actions={[
            {
              label: "View transaction",
              icon: <Eye size={16} />,
              onClick: () => router.push(`/admin/payments/${row.original.id}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Finance</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Payments</h1>
          <p className="mt-2 text-sm text-[#718071]">Review transaction statuses, provider references, attempts, and refunds.</p>
        </div>
        <p className="text-xs text-[#718071]">Charges and refunds are not initiated from this ledger.</p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Transactions", value: payments.length },
          { label: "Successful", value: successfulCount },
          { label: "Refund activity", value: refundCount },
        ].map((metric) => (
          <article key={metric.label} className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
            <p className="text-3xl font-bold">{loading ? "—" : metric.value}</p>
            <p className="mt-1 text-sm text-[#718071]">{metric.label}</p>
          </article>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <label className="text-sm font-semibold">
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as PaymentStatus | "ALL")}
            className="ml-2 rounded-xl border border-[#dfe4dc] bg-white px-3 py-2.5"
          >
            <option value="ALL">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Channel
          <select
            value={channelFilter}
            onChange={(event) => setChannelFilter(event.target.value)}
            className="ml-2 rounded-xl border border-[#dfe4dc] bg-white px-3 py-2.5"
          >
            <option value="ALL">All channels</option>
            {channels.map((channel) => <option key={channel} value={channel}>{channel}</option>)}
          </select>
        </label>
      </div>

      {notice && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading payments…</p>
      ) : notice ? (
        <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Payments could not be loaded.</p>
      ) : (
        <section className="mt-5 rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={filteredPayments}
            searchPlaceholder="Search payment, order, or customer"
            pageSize={10}
            emptyMessage={payments.length ? "No transactions match these filters." : "No payment transactions have been recorded yet."}
          />
        </section>
      )}
      {!loading && payments.length === 0 && !notice && (
        <p className="mt-4 flex items-center gap-2 text-xs text-[#718071]">
          <ReceiptText size={15} /> Transactions appear here once a payment provider creates records.
        </p>
      )}
    </div>
  );
}
