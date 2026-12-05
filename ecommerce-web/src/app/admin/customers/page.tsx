"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Pencil, UserRound, UserX } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  user: {
    email: string;
    phone: string | null;
    status: "ACTIVE" | "INACTIVE" | "LOCKED";
    createdAt: string;
    deletedAt: string | null;
  };
  _count: { orders: number };
};

function displayName(customer: Customer) {
  return [customer.firstName, customer.lastName].filter(Boolean).join(" ") || customer.user.email;
}

export default function CustomersAdminPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCustomers() {
      try {
        const response = await fetch(`${API_V1}/customers`, { headers: adminHeaders(false) });
        if (!response.ok) {
          if (response.status === 401) setSessionExpired(true);
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load customers.");
        }
        const result = await response.json() as Customer[];
        if (active) setCustomers(Array.isArray(result) ? result : []);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load customers.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCustomers();
    return () => {
      active = false;
    };
  }, []);

  const columns: ColumnDef<Customer>[] = [
    {
      id: "customer",
      header: "Customer",
      accessorFn: displayName,
      cell: ({ row }) => (
        <div>
          <p className="font-semibold">{displayName(row.original)}</p>
          <p className="text-xs text-[#718071]">{row.original.user.email}</p>
        </div>
      ),
    },
    { accessorFn: (row) => row.user.phone ?? "—", id: "phone", header: "Phone" },
    {
      id: "orders",
      header: "Orders",
      accessorFn: (row) => row._count.orders,
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => row.user.status,
      cell: ({ row }) => (
        <span className="rounded-full bg-[#edf1e9] px-2.5 py-1 text-xs font-bold">
          {row.original.user.status}
        </span>
      ),
    },
    {
      id: "joined",
      header: "Joined",
      accessorFn: (row) => new Date(row.user.createdAt).getTime(),
      cell: ({ row }) => new Date(row.original.user.createdAt).toLocaleDateString(),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          label={`Actions for ${displayName(row.original)}`}
          actions={[
            { label: "View", icon: <Eye size={16} />, onClick: () => router.push(`/admin/customers/${row.original.id}`) },
            { label: "Edit", icon: <Pencil size={16} />, onClick: () => router.push(`/admin/customers/${row.original.id}/edit`) },
            ...(row.original.user.status === "ACTIVE"
              ? [{
                  label: "Deactivate",
                  icon: <UserX size={16} />,
                  destructive: true,
                  onClick: () => router.push(`/admin/customers/${row.original.id}/deactivate`),
                }]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">People</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Customers</h1>
          <p className="mt-2 text-sm text-[#718071]">Review customer profiles, account status, addresses, and order history.</p>
        </div>
        <p className="flex items-center gap-2 text-xs text-[#718071]"><UserRound size={15} /> Customer accounts are created through registration.</p>
      </div>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading customers…</p>
      ) : notice ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p>{sessionExpired ? "Your admin session has expired. Sign in again to view customers." : notice}</p>
          {sessionExpired && (
            <button
              type="button"
              onClick={() => {
                window.sessionStorage.removeItem("wildwood_admin_token");
                window.location.reload();
              }}
              className="rounded-lg bg-[#173f35] px-3 py-2 font-bold text-white"
            >
              Sign in again
            </button>
          )}
        </div>
      ) : (
        <section className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={customers}
            searchPlaceholder="Search customers"
            pageSize={10}
            emptyMessage="No customer accounts found."
          />
        </section>
      )}
    </div>
  );
}
