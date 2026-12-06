"use client";

import Link from "next/link";
import { Banknote, CheckCircle2, Clock, CreditCard, RefreshCw, Smartphone, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type OrderPayment = {
  id: string;
  reference: string;
  providerReference: string | null;
  channel: string | null;
  amount: string;
  currency: string;
  status: string;
};

type OrderSummary = {
  id: string;
  orderNumber: string;
  status: string;
  currency: string;
  subtotal: string;
  shippingTotal: string;
  payableTotal: string;
  createdAt: string;
  items: Array<{
    id: string;
    name: string;
    sku: string;
    quantity: number;
    unitPrice: string;
    total: string;
  }>;
  addresses: Array<{
    recipient: string;
    phone: string;
    line1: string;
    line2: string | null;
    county: string;
    town: string;
    estate: string | null;
  }>;
  payments: OrderPayment[];
};

function formatMoney(amount: string | number, currency = "KES") {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

function paymentChannelLabel(channel: string | null) {
  if (channel === "MPESA") return "M-Pesa (STK Push)";
  if (channel === "CARD") return "Card (Stripe)";
  if (channel === "PAY_ON_DELIVERY") return "Pay on Delivery";
  return channel ?? "Payment";
}

export function OrderStatusClient({
  orderNumber,
  orderToken,
  sessionId,
  canceled = false,
}: {
  orderNumber: string;
  orderToken: string;
  sessionId?: string;
  canceled?: boolean;
}) {
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [simulationMode, setSimulationMode] = useState(false);
  const [loading, setLoading] = useState(Boolean(orderNumber));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mpesaPhoneOverride, setMpesaPhoneOverride] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(orderNumber ? "" : "Order number is missing.");

  const getResolvedToken = useCallback(() => {
    if (orderToken) return orderToken;
    if (typeof window !== "undefined" && orderNumber) {
      return window.sessionStorage.getItem(`wildwood_order_${orderNumber}`) ?? "";
    }
    return "";
  }, [orderNumber, orderToken]);

  const fetchOrderSnapshot = useCallback(async () => {
    if (!orderNumber) return null;
    const token = getResolvedToken();
    const endpoint = sessionId
      ? `/api/checkout/card/verify?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}&session_id=${encodeURIComponent(sessionId)}`
      : `/api/checkout/orders/${encodeURIComponent(orderNumber)}${token ? `?token=${encodeURIComponent(token)}` : ""}`;

    const response = await fetch(endpoint, { cache: "no-store" });
    const data = (await response.json()) as {
      order?: OrderSummary;
      simulationMode?: boolean;
      message?: string;
    };
    if (!response.ok || !data.order) {
      throw new Error(data.message || "Could not load order details.");
    }
    return { order: data.order, simulationMode: Boolean(data.simulationMode) };
  }, [getResolvedToken, orderNumber, sessionId]);

  const loadOrder = useCallback(async () => {
    try {
      const snapshot = await fetchOrderSnapshot();
      if (snapshot) {
        setOrder(snapshot.order);
        setSimulationMode(snapshot.simulationMode);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load order details.");
    } finally {
      setLoading(false);
    }
  }, [fetchOrderSnapshot]);

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    fetchOrderSnapshot()
      .then((snapshot) => {
        if (!active || !snapshot) return;
        setOrder(snapshot.order);
        setSimulationMode(snapshot.simulationMode);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof Error ? reason.message : "Could not load order details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOrderSnapshot, orderNumber]);

  const hasPendingOnlinePayment = Boolean(
    order?.payments.some(
      (p) =>
        p.channel !== "PAY_ON_DELIVERY" &&
        ["INITIATED", "PENDING", "PROCESSING"].includes(p.status),
    ),
  );

  useEffect(() => {
    if (!hasPendingOnlinePayment) return;
    const timer = window.setInterval(() => {
      void loadOrder();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [hasPendingOnlinePayment, loadOrder]);

  async function retryPayment(payment: OrderPayment) {
    setBusyId(payment.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/checkout/payments/${encodeURIComponent(payment.id)}/retry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderToken: getResolvedToken(),
            ...(payment.channel === "MPESA" && mpesaPhoneOverride.trim()
              ? { mpesaPhone: mpesaPhoneOverride.trim() }
              : {}),
          }),
        },
      );
      const data = (await response.json()) as {
        message?: string;
        checkoutUrl?: string | null;
        order?: OrderSummary;
      };
      if (!response.ok) {
        throw new Error(data.message || "Could not retry payment.");
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (data.order) setOrder(data.order);
      if (data.message) setNotice(data.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not retry payment.");
    } finally {
      setBusyId(null);
    }
  }

  async function simulatePayment(paymentId: string, outcome: "SUCCESSFUL" | "FAILED") {
    setBusyId(paymentId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/checkout/payments/${encodeURIComponent(paymentId)}/simulate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderToken: getResolvedToken(), outcome }),
        },
      );
      const data = (await response.json()) as {
        message?: string;
        order?: OrderSummary;
      };
      if (!response.ok || !data.order) {
        throw new Error(data.message || "Could not simulate payment.");
      }
      setOrder(data.order);
      setNotice(
        outcome === "SUCCESSFUL"
          ? "Simulated payment confirmed."
          : "Simulated payment marked as failed.",
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not simulate payment.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <main className="bg-[#f7f8f4] px-5 py-12 text-[#172117]">
        <div className="mx-auto max-w-3xl rounded-[24px] border border-[#dfe4dc] bg-white p-8">
          <p className="text-sm text-[#718071]">Loading order status...</p>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="bg-[#f7f8f4] px-5 py-12 text-[#172117]">
        <div className="mx-auto max-w-3xl rounded-[24px] border border-red-200 bg-white p-8">
          <h1 className="text-2xl font-bold">Order unavailable</h1>
          <p className="mt-2 text-sm text-red-700">{error || "We could not find this order."}</p>
          <Link
            href="/shop"
            className="mt-5 inline-block rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white"
          >
            Return to shop
          </Link>
        </div>
      </main>
    );
  }

  const address = order.addresses[0];

  return (
    <main className="bg-[#f7f8f4] px-5 py-10 text-[#172117]">
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="rounded-[28px] border border-[#dfe4dc] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">
                Order {order.orderNumber}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">
                {order.status === "PAYMENT_CONFIRMED"
                  ? "Payment confirmed"
                  : order.status === "PROCESSING"
                    ? "Order confirmed"
                    : "Complete your payment"}
              </h1>
              <p className="mt-1 text-sm text-[#647064]">
                Placed on {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
            <span className="rounded-full bg-[#edf1e9] px-4 py-1.5 text-xs font-bold text-[#173f35]">
              {order.status.replaceAll("_", " ")}
            </span>
          </div>

          {canceled && (
            <p role="alert" className="mt-5 rounded-xl border border-[#eadfca] bg-[#fff9eb] px-4 py-3 text-sm text-[#765b24]">
              Card checkout was canceled before completion. You can retry your card payment below.
            </p>
          )}
          {notice && (
            <p role="status" className="mt-5 rounded-xl border border-[#c9ddca] bg-[#f0f7ef] px-4 py-3 text-sm text-[#315a43]">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
        </section>

        <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf0ea] pb-4">
            <h2 className="text-lg font-bold">Payment breakdown</h2>
            <button
              type="button"
              onClick={() => void loadOrder()}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173f35] hover:underline"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh status
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {order.payments.map((payment) => {
              const Icon =
                payment.channel === "MPESA"
                  ? Smartphone
                  : payment.channel === "CARD"
                    ? CreditCard
                    : Banknote;
              const isPaid = payment.status === "SUCCESSFUL";
              const isFailed = payment.status === "FAILED" || payment.status === "CANCELLED";
              const isPod = payment.channel === "PAY_ON_DELIVERY";
              const canAction = !isPaid && !isPod;

              return (
                <div
                  key={payment.id}
                  className="rounded-2xl border border-[#dfe4dc] bg-[#fafbf8] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#173f35] shadow-xs">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold">{paymentChannelLabel(payment.channel)}</p>
                        <p className="text-xs text-[#718071]">Ref: {payment.reference}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-bold text-[#173f35]">
                        {formatMoney(payment.amount, payment.currency)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                          isPaid
                            ? "bg-[#e3f3e6] text-[#245b38]"
                            : isFailed
                              ? "bg-red-100 text-red-700"
                              : "bg-[#edf1e9] text-[#536154]"
                        }`}
                      >
                        {isPaid ? (
                          <CheckCircle2 size={13} aria-hidden="true" />
                        ) : isFailed ? (
                          <XCircle size={13} aria-hidden="true" />
                        ) : (
                          <Clock size={13} aria-hidden="true" />
                        )}
                        {payment.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>

                  {isPod && !isPaid && (
                    <p className="mt-3 text-xs text-[#647064]">
                      Have {formatMoney(payment.amount, payment.currency)} ready via cash or M-Pesa when your delivery arrives.
                    </p>
                  )}

                  {canAction && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e5e9e2] pt-3">
                      {payment.channel === "MPESA" && (
                        <>
                          <input
                            type="tel"
                            value={mpesaPhoneOverride}
                            onChange={(e) => setMpesaPhoneOverride(e.target.value)}
                            placeholder="Optional new M-Pesa phone"
                            className="rounded-full border border-[#cfd7cb] bg-white px-4 py-2 text-xs outline-none focus:border-[#173f35]"
                          />
                          <button
                            type="button"
                            disabled={busyId === payment.id}
                            onClick={() => void retryPayment(payment)}
                            className="rounded-full border border-[#173f35] px-4 py-2 text-xs font-bold text-[#173f35] transition hover:bg-[#173f35] hover:text-white disabled:opacity-60"
                          >
                            Resend STK prompt
                          </button>
                        </>
                      )}

                      {payment.channel === "CARD" && (
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void retryPayment(payment)}
                          className="rounded-full bg-[#173f35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245b4d] disabled:opacity-60"
                        >
                          {isFailed ? "Retry card payment" : "Continue to card checkout"}
                        </button>
                      )}

                      {simulationMode && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === payment.id}
                            onClick={() => void simulatePayment(payment.id, "SUCCESSFUL")}
                            className="rounded-full bg-[#25d366] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1fb957] disabled:opacity-60"
                          >
                            Simulate Success
                          </button>
                          <button
                            type="button"
                            disabled={busyId === payment.id}
                            onClick={() => void simulatePayment(payment.id, "FAILED")}
                            className="rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            Simulate Failure
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
            <h2 className="text-lg font-bold">Items ordered</h2>
            <ul className="mt-4 divide-y divide-[#edf0ea] text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-[#718071]">
                      Qty {item.quantity} · {item.sku}
                    </p>
                  </div>
                  <span className="font-bold text-[#173f35]">
                    {formatMoney(item.total, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-[#edf0ea] pt-3 text-base font-bold">
              <span>Total</span>
              <span className="text-[#173f35]">{formatMoney(order.payableTotal, order.currency)}</span>
            </div>
          </section>

          {address && (
            <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
              <h2 className="text-lg font-bold">Delivery address</h2>
              <div className="mt-4 space-y-1 text-sm text-[#536154]">
                <p className="font-bold text-[#172117]">{address.recipient}</p>
                <p>{address.phone}</p>
                <p>{address.line1}</p>
                {address.line2 && <p>{address.line2}</p>}
                <p>
                  {[address.estate, address.town, address.county].filter(Boolean).join(", ")}
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/shop"
                  className="rounded-full bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#245b4d]"
                >
                  Continue shopping
                </Link>
                <Link
                  href="/account"
                  className="rounded-full border border-[#cfd7cb] px-5 py-2.5 text-sm font-bold text-[#173f35] transition hover:border-[#173f35]"
                >
                  View my account
                </Link>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
