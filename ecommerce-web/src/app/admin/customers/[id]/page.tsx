"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Pencil, UserX } from "lucide-react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  user: { email: string; phone: string | null; status: string; createdAt: string; deletedAt: string | null };
  addresses: Array<{
    id: string;
    type: string;
    recipient: string;
    phone: string;
    line1: string;
    line2: string | null;
    county: string;
    town: string;
    estate: string | null;
    postalCode: string | null;
    isDefault: boolean;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    payableTotal: string;
    currency: string;
    createdAt: string;
  }>;
};

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCustomer() {
      try {
        const response = await fetch(`${API_V1}/customers/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load customer.");
        }
        const result = await response.json() as Customer;
        if (active) setCustomer(result);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load customer.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCustomer();
    return () => {
      active = false;
    };
  }, [id]);

  const name = customer
    ? [customer.firstName, customer.lastName].filter(Boolean).join(" ") || customer.user.email
    : "Customer";

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 lg:px-8">
      <Link href="/admin/customers" className="text-sm font-semibold text-[#536154] hover:underline">← Back to customers</Link>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading customer…</p>
      ) : !customer ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Customer not found."}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#718071]">Customer profile</p>
              <h1 className="mt-1 text-3xl font-bold">{name}</h1>
              <p className="mt-2 text-sm text-[#718071]">Joined {new Date(customer.user.createdAt).toLocaleDateString()}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/customers/${id}/edit`} className="flex items-center gap-2 rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold">
                <Pencil size={16} /> Edit customer
              </Link>
              {customer.user.status === "ACTIVE" && (
                <Link href={`/admin/customers/${id}/deactivate`} className="flex items-center gap-2 rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white">
                  <UserX size={16} /> Deactivate
                </Link>
              )}
            </div>
          </div>
          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Account</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Email</dt><dd className="mt-1">{customer.user.email}</dd></div>
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Phone</dt><dd className="mt-1">{customer.user.phone || "Not provided"}</dd></div>
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Status</dt><dd className="mt-1 font-semibold">{customer.user.status}</dd></div>
                {customer.user.deletedAt && (
                  <div><dt className="text-xs font-bold uppercase text-[#718071]">Deactivated</dt><dd className="mt-1">{new Date(customer.user.deletedAt).toLocaleDateString()}</dd></div>
                )}
              </dl>
            </section>

            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 lg:col-span-2">
              <h2 className="text-lg font-bold">Addresses</h2>
              {customer.addresses.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {customer.addresses.map((address) => (
                    <article key={address.id} className="rounded-xl border border-[#edf0ea] p-4 text-sm leading-6">
                      <p className="font-bold">{address.type}{address.isDefault ? " · Default" : ""}</p>
                      <p className="mt-1">{address.recipient}</p>
                      <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
                      <p>{[address.estate, address.town, address.county, address.postalCode].filter(Boolean).join(", ")}</p>
                      <p className="text-[#718071]">{address.phone}</p>
                    </article>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-[#718071]">No saved addresses.</p>}
            </section>
          </div>

          <section className="mt-5 overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
            <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Recent orders</h2>
            {customer.orders.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#fafbf8] text-xs uppercase text-[#718071]">
                    <tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Total</th></tr>
                  </thead>
                  <tbody>
                    {customer.orders.map((order) => (
                      <tr key={order.id} className="border-t border-[#edf0ea]">
                        <td className="px-5 py-4"><Link className="font-semibold text-[#173f35] hover:underline" href={`/admin/orders/${order.id}`}>{order.orderNumber}</Link></td>
                        <td className="px-5 py-4">{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td className="px-5 py-4">{order.status.replaceAll("_", " ")}</td>
                        <td className="px-5 py-4 text-right">{new Intl.NumberFormat("en-KE", { style: "currency", currency: order.currency }).format(Number(order.payableTotal))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-6 text-sm text-[#718071]">No orders for this customer.</p>}
          </section>
        </>
      )}
    </div>
  );
}
