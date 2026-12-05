"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
  currency: string;
  subtotal: string;
  discountTotal: string;
  shippingTotal: string;
  taxTotal: string;
  payableTotal: string;
  createdAt: string;
  customer: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    user: { email: string; phone: string | null };
  } | null;
  items: Array<{
    id: string;
    name: string;
    sku: string;
    quantity: number;
    unitPrice: string;
    total: string;
    variant: { name: string; sku: string } | null;
  }>;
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
  }>;
  statusHistory: Array<{ id: string; status: OrderStatus; note: string | null; createdAt: string }>;
  payments: Array<{
    id: string;
    reference: string;
    channel: string | null;
    amount: string;
    currency: string;
    status: string;
    createdAt: string;
  }>;
};

const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PAYMENT_CONFIRMED", "CANCELLED"],
  PAYMENT_CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["SHIPPED", "OUT_FOR_DELIVERY", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED", "RETURN_REQUESTED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "RETURN_REQUESTED"],
  DELIVERED: ["RETURN_REQUESTED"],
  CANCELLED: ["REFUNDED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

function currency(value: string, code: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency: code }).format(Number(value));
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadOrder() {
      try {
        const response = await fetch(`${API_V1}/orders/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load order.");
        }
        const result = await response.json() as Order;
        if (active) {
          setOrder(result);
          setNextStatus(nextStatuses[result.status][0] ?? "");
        }
      } catch (error) {
        if (active) {
          setIsError(true);
          setNotice(error instanceof Error ? error.message : "Could not load order.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadOrder();
    return () => {
      active = false;
    };
  }, [id]);

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || !nextStatus) return;
    setBusy(true);
    setNotice("");
    setIsError(false);
    try {
      const response = await fetch(`${API_V1}/orders/${id}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ status: nextStatus, note }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not update order.");
      }
      const result = await response.json() as Order;
      setOrder((current) => current ? { ...current, ...result } : result);
      setNextStatus(nextStatuses[result.status][0] ?? "");
      setNote("");
      setNotice("Order status updated.");
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not update order.");
    } finally {
      setBusy(false);
    }
  }

  const customerName = order?.customer
    ? [order.customer.firstName, order.customer.lastName].filter(Boolean).join(" ") || order.customer.user.email
    : "Guest checkout";

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 lg:px-8">
      <Link href="/admin/orders" className="text-sm font-semibold text-[#536154] hover:underline">← Back to orders</Link>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading order…</p>
      ) : !order ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Order not found."}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#718071]">Order details</p>
              <h1 className="mt-1 text-3xl font-bold">{order.orderNumber}</h1>
              <p className="mt-2 text-sm text-[#718071]">Placed {new Date(order.createdAt).toLocaleString()}</p>
            </div>
            <span className="rounded-full bg-[#edf1e9] px-3 py-1.5 text-sm font-bold">{order.status.replaceAll("_", " ")}</span>
          </div>

          {notice && <p role={isError ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm ${isError ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{notice}</p>}

          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
            <section className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
              <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Items</h2>
              <div className="divide-y divide-[#edf0ea]">
                {order.items.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-semibold">{item.name}{item.variant ? ` · ${item.variant.name}` : ""}</p>
                      <p className="mt-1 text-xs text-[#718071]">{item.variant?.sku ?? item.sku} · Qty {item.quantity}</p>
                    </div>
                    <div className="text-right text-sm">
                      <p>{currency(item.total, order.currency)}</p>
                      <p className="text-xs text-[#718071]">{currency(item.unitPrice, order.currency)} each</p>
                    </div>
                  </div>
                ))}
              </div>
              <dl className="space-y-2 border-t border-[#edf0ea] px-5 py-4 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{currency(order.subtotal, order.currency)}</dd></div>
                <div className="flex justify-between"><dt>Discount</dt><dd>-{currency(order.discountTotal, order.currency)}</dd></div>
                <div className="flex justify-between"><dt>Shipping</dt><dd>{currency(order.shippingTotal, order.currency)}</dd></div>
                <div className="flex justify-between"><dt>Tax</dt><dd>{currency(order.taxTotal, order.currency)}</dd></div>
                <div className="flex justify-between border-t border-[#edf0ea] pt-3 text-base font-bold"><dt>Total</dt><dd>{currency(order.payableTotal, order.currency)}</dd></div>
              </dl>
            </section>

            <div className="space-y-5">
              <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
                <h2 className="text-lg font-bold">Customer</h2>
                {order.customer ? (
                  <div className="mt-3 space-y-1 text-sm">
                    <Link href={`/admin/customers/${order.customer.id}`} className="font-semibold text-[#173f35] hover:underline">{customerName}</Link>
                    <p className="text-[#718071]">{order.customer.user.email}</p>
                    {order.customer.user.phone && <p className="text-[#718071]">{order.customer.user.phone}</p>}
                  </div>
                ) : <p className="mt-3 text-sm text-[#718071]">{customerName}</p>}
              </section>

              {order.addresses.map((address) => (
                <section key={address.id} className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
                  <h2 className="text-lg font-bold">{address.type === "SHIPPING" ? "Shipping address" : "Billing address"}</h2>
                  <div className="mt-3 text-sm leading-6 text-[#536154]">
                    <p className="font-semibold">{address.recipient}</p>
                    <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
                    <p>{[address.estate, address.town, address.county, address.postalCode].filter(Boolean).join(", ")}</p>
                    <p>{address.phone}</p>
                  </div>
                </section>
              ))}

              <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
                <h2 className="text-lg font-bold">Payments</h2>
                {order.payments.length ? (
                  <ul className="mt-3 space-y-3">
                    {order.payments.map((payment) => (
                      <li key={payment.id} className="border-t border-[#edf0ea] pt-3 text-sm">
                        <p className="font-semibold">{payment.status.replaceAll("_", " ")} · {currency(payment.amount, payment.currency)}</p>
                        <p className="mt-1 text-xs text-[#718071]">{payment.channel ?? "Payment"} · {payment.reference}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-3 text-sm text-[#718071]">No payment records.</p>}
              </section>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Update status</h2>
              {nextStatuses[order.status].length ? (
                <form onSubmit={updateStatus} className="mt-4 space-y-4">
                  <label className="block text-sm font-semibold">
                    Move to
                    <select
                      required
                      value={nextStatus}
                      onChange={(event) => setNextStatus(event.target.value as OrderStatus)}
                      className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3"
                    >
                      {nextStatuses[order.status].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold">
                    Note (optional)
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      maxLength={1000}
                      rows={3}
                      className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3"
                    />
                  </label>
                  <button disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                    {busy ? "Saving…" : "Update status"}
                  </button>
                </form>
              ) : <p className="mt-3 text-sm text-[#718071]">This order is in a final status.</p>}
            </section>

            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Status history</h2>
              {order.statusHistory.length ? (
                <ol className="mt-4 space-y-4">
                  {order.statusHistory.map((entry) => (
                    <li key={entry.id} className="border-l-2 border-[#dfe4dc] pl-4">
                      <p className="text-sm font-semibold">{entry.status.replaceAll("_", " ")}</p>
                      {entry.note && <p className="mt-1 text-sm text-[#536154]">{entry.note}</p>}
                      <p className="mt-1 text-xs text-[#718071]">{new Date(entry.createdAt).toLocaleString()}</p>
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-3 text-sm text-[#718071]">No status changes recorded.</p>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
