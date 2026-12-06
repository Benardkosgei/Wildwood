"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Payment = {
  id: string;
  reference: string;
  providerReference: string | null;
  channel: string | null;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    orderNumber: string;
    status: string;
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
    items: Array<{ id: string; name: string; sku: string; quantity: number; unitPrice: string; total: string }>;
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
  };
  attempts: Array<{ id: string; channel: string; status: string; createdAt: string }>;
  webhooks: Array<{
    id: string;
    eventKey: string;
    signatureValid: boolean;
    processedAt: string | null;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    amount: string;
    currency: string;
    status: string;
    reason: string | null;
    createdAt: string;
  }>;
};

function amount(value: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(Number(value));
}

export default function PaymentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingPod, setConfirmingPod] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPayment() {
      try {
        const response = await fetch(`${API_V1}/payments/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load payment.");
        }
        const result = await response.json() as Payment;
        if (active) setPayment(result);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load payment.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPayment();
    return () => {
      active = false;
    };
  }, [id]);

  async function confirmPayOnDelivery() {
    if (!payment) return;
    setConfirmingPod(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/payments/${payment.id}/confirm-pod`, {
        method: "PATCH",
        headers: adminHeaders(false),
      });
      if (!response.ok) {
        const result = (await response.json()) as { message?: string | string[] };
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(", ")
            : result.message ?? "Could not confirm Pay on Delivery payment.",
        );
      }
      const reloaded = await fetch(`${API_V1}/payments/${payment.id}`, {
        headers: adminHeaders(false),
      });
      if (reloaded.ok) {
        setPayment((await reloaded.json()) as Payment);
      }
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not confirm Pay on Delivery payment.",
      );
    } finally {
      setConfirmingPod(false);
    }
  }

  const customerName = payment?.order.customer
    ? [payment.order.customer.firstName, payment.order.customer.lastName].filter(Boolean).join(" ")
      || payment.order.customer.user.email
    : "Guest checkout";

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 lg:px-8">
      <Link href="/admin/payments" className="text-sm font-semibold text-[#536154] hover:underline">← Back to payments</Link>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading payment…</p>
      ) : !payment ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Payment not found."}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#718071]">Payment transaction</p>
              <h1 className="mt-1 break-all text-3xl font-bold">{payment.reference}</h1>
              <p className="mt-2 text-sm text-[#718071]">Created {new Date(payment.createdAt).toLocaleString()}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {payment.channel === "PAY_ON_DELIVERY" && payment.status === "PENDING" && (
                <button
                  type="button"
                  disabled={confirmingPod}
                  onClick={() => void confirmPayOnDelivery()}
                  className="rounded-full bg-[#173f35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245b4d] disabled:opacity-60"
                >
                  {confirmingPod ? "Updating…" : "Mark POD collected"}
                </button>
              )}
              <span className="rounded-full bg-[#edf1e9] px-3 py-1.5 text-sm font-bold">{payment.status.replaceAll("_", " ")}</span>
            </div>
          </div>

          <p className="mt-5 rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-xs leading-5 text-[#718071]">
            This page is a transaction ledger. Payment payloads are withheld, and charges or refunds are not initiated here.
          </p>

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Transaction details</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Amount</dt><dd className="mt-1 text-xl font-bold">{amount(payment.amount, payment.currency)}</dd></div>
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Channel</dt><dd className="mt-1">{payment.channel || "Not specified"}</dd></div>
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Provider reference</dt><dd className="mt-1 break-all">{payment.providerReference || "Not assigned"}</dd></div>
                <div><dt className="text-xs font-bold uppercase text-[#718071]">Last updated</dt><dd className="mt-1">{new Date(payment.updatedAt).toLocaleString()}</dd></div>
              </dl>
            </section>

            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Order</h2>
              <Link href={`/admin/orders/${payment.order.id}`} className="mt-3 inline-block font-bold text-[#173f35] hover:underline">
                {payment.order.orderNumber}
              </Link>
              <p className="mt-1 text-sm text-[#718071]">{payment.order.status.replaceAll("_", " ")}</p>
              <p className="mt-3 text-sm font-semibold">{customerName}</p>
              {payment.order.customer && (
                <>
                  <Link href={`/admin/customers/${payment.order.customer.id}`} className="mt-1 block text-sm text-[#536154] hover:underline">
                    {payment.order.customer.user.email}
                  </Link>
                  {payment.order.customer.user.phone && <p className="mt-1 text-sm text-[#718071]">{payment.order.customer.user.phone}</p>}
                </>
              )}
            </section>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
              <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Payment attempts</h2>
              {payment.attempts.length ? (
                <div className="divide-y divide-[#edf0ea]">
                  {payment.attempts.map((attempt) => (
                    <div key={attempt.id} className="flex flex-wrap justify-between gap-2 px-5 py-4 text-sm">
                      <div><p className="font-semibold">{attempt.channel}</p><p className="text-xs text-[#718071]">{new Date(attempt.createdAt).toLocaleString()}</p></div>
                      <span className="font-bold">{attempt.status.replaceAll("_", " ")}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="px-5 py-6 text-sm text-[#718071]">No payment attempts recorded.</p>}
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
              <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Refunds</h2>
              {payment.refunds.length ? (
                <div className="divide-y divide-[#edf0ea]">
                  {payment.refunds.map((refund) => (
                    <div key={refund.id} className="px-5 py-4 text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-semibold">{amount(refund.amount, refund.currency)}</p>
                        <span className="font-bold">{refund.status.replaceAll("_", " ")}</span>
                      </div>
                      {refund.reason && <p className="mt-1 text-[#536154]">{refund.reason}</p>}
                      <p className="mt-1 text-xs text-[#718071]">{new Date(refund.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="px-5 py-6 text-sm text-[#718071]">No refunds recorded.</p>}
            </section>
          </div>

          <section className="mt-5 overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
            <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Provider events</h2>
            {payment.webhooks.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#fafbf8] text-xs uppercase text-[#718071]">
                    <tr><th className="px-5 py-3">Event</th><th className="px-5 py-3">Signature</th><th className="px-5 py-3">Processed</th><th className="px-5 py-3">Received</th></tr>
                  </thead>
                  <tbody>
                    {payment.webhooks.map((event) => (
                      <tr key={event.id} className="border-t border-[#edf0ea]">
                        <td className="px-5 py-4 font-semibold">{event.eventKey}</td>
                        <td className="px-5 py-4">{event.signatureValid ? "Valid" : "Invalid"}</td>
                        <td className="px-5 py-4">{event.processedAt ? new Date(event.processedAt).toLocaleString() : "Pending"}</td>
                        <td className="px-5 py-4">{new Date(event.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-6 text-sm text-[#718071]">No provider events recorded.</p>}
          </section>

          <section className="mt-5 overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
            <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Order items</h2>
            {payment.order.items.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#fafbf8] text-xs uppercase text-[#718071]">
                    <tr><th className="px-5 py-3">Item</th><th className="px-5 py-3">SKU</th><th className="px-5 py-3">Quantity</th><th className="px-5 py-3 text-right">Total</th></tr>
                  </thead>
                  <tbody>
                    {payment.order.items.map((item) => (
                      <tr key={item.id} className="border-t border-[#edf0ea]">
                        <td className="px-5 py-4 font-semibold">{item.name}</td>
                        <td className="px-5 py-4">{item.sku}</td>
                        <td className="px-5 py-4">{item.quantity}</td>
                        <td className="px-5 py-4 text-right">{amount(item.total, payment.order.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-6 text-sm text-[#718071]">No order items recorded.</p>}
          </section>
        </>
      )}
    </div>
  );
}
