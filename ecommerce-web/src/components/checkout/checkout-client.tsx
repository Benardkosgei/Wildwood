"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, Check, CreditCard, Layers, Lock, MapPin, Pencil, Plus, Smartphone } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { toast } from "@/lib/swal";
import type { CustomerAddress } from "@/lib/auth-dal";

/**
 * Normalises a Kenyan phone number to the 254XXXXXXXXX format expected by
 * the M-Pesa STK Push API. Mirrors the server-side normalizeMpesaPhone logic
 * so the user sees a clean number in the field and the API never rejects it
 * for formatting reasons.
 */
function normalizeMpesaPhone(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits))  return `254${digits}`;
  if (/^2540[17]\d{8}$/.test(digits)) return `254${digits.slice(3).replace(/^0/, "")}`;
  return digits;
}

type PaymentMethodKey = "MPESA" | "CARD" | "PAY_ON_DELIVERY";

type MethodsResponse = {
  currency: string;
  allowMultipleMethods: boolean;
  simulationMode: boolean;
  methods: Record<PaymentMethodKey, { enabled: boolean; mode: string; label: string; provider?: string }>;
  shipping: { defaultFee: number; freeThreshold: number };
};

type CartItem = {
  id: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    slug: string;
    regularPrice: string | null;
    salePrice: string | null;
    currency?: string;
  };
  variant?: { id: string; name: string; regularPrice: string; salePrice: string | null } | null;
};

type CheckoutClientProps = {
  initialCustomer: {
    email: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
  } | null;
  savedAddresses: CustomerAddress[];
};

const inputClass =
  "mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35]";

function formatMoney(amount: number, currency = "KES") {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function itemUnitPrice(item: CartItem): number {
  const raw = item.variant
    ? (item.variant.salePrice ?? item.variant.regularPrice)
    : (item.product.salePrice ?? item.product.regularPrice);
  return Number(raw ?? 0);
}

/** One line summary of a saved address for display in the card. */
function addressSummary(a: CustomerAddress) {
  return [a.line1, a.estate, a.town, a.county].filter(Boolean).join(", ");
}

export function CheckoutClient({ initialCustomer, savedAddresses }: CheckoutClientProps) {
  const router = useRouter();
  const [guestKey, setGuestKey] = useState<string | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [methodsConfig, setMethodsConfig] = useState<MethodsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // ── Address selector state ──────────────────────────────────────────
  // "pick"   = showing saved address cards to choose from
  // "edit"   = editing a chosen address (pre-filled) or typing a new one
  const shippingAddresses = savedAddresses.filter((a) => a.type === "SHIPPING");
  const defaultAddress = shippingAddresses.find((a) => a.isDefault) ?? shippingAddresses[0] ?? null;

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    defaultAddress?.id ?? null,
  );
  const [addressMode, setAddressMode] = useState<"pick" | "edit">(
    shippingAddresses.length > 0 ? "pick" : "edit",
  );

  // ── Delivery fields ─────────────────────────────────────────────────
  const [recipient, setRecipient] = useState(
    defaultAddress?.recipient ??
    [initialCustomer?.firstName, initialCustomer?.lastName].filter(Boolean).join(" "),
  );
  const [phone, setPhone] = useState(defaultAddress?.phone ?? initialCustomer?.phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialCustomer?.email ?? "");
  const [county, setCounty] = useState(defaultAddress?.county ?? "Nairobi");
  const [town, setTown] = useState(defaultAddress?.town ?? "Nairobi");
  const [estate, setEstate] = useState(defaultAddress?.estate ?? "");
  const [line1, setLine1] = useState(defaultAddress?.line1 ?? "");
  const [line2, setLine2] = useState(defaultAddress?.line2 ?? "");
  const [postalCode, setPostalCode] = useState(defaultAddress?.postalCode ?? "");

  const [splitMode, setSplitMode] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [singleMethod, setSingleMethod] = useState<PaymentMethodKey>("MPESA");
  const [selectedMethods, setSelectedMethods] = useState<PaymentMethodKey[]>(["MPESA", "PAY_ON_DELIVERY"]);
  const [splitAmounts, setSplitAmounts] = useState<Record<PaymentMethodKey, string>>({ MPESA: "", CARD: "", PAY_ON_DELIVERY: "" });
  const [mpesaPhone, setMpesaPhone] = useState(defaultAddress?.phone ?? initialCustomer?.phone ?? "");

  /** Fill all delivery fields from a saved address. */
  function applyAddress(a: CustomerAddress) {
    setRecipient(a.recipient);
    setPhone(a.phone);
    setCounty(a.county);
    setTown(a.town);
    setEstate(a.estate ?? "");
    setLine1(a.line1);
    setLine2(a.line2 ?? "");
    setPostalCode(a.postalCode ?? "");
    setMpesaPhone(normalizeMpesaPhone(a.phone));
  }

  useEffect(() => {
    const key = window.localStorage.getItem("wildwood_guest_cart");
    async function load() {
      try {
        const [methodsRes, cartRes] = await Promise.all([
          fetch("/api/checkout", { cache: "no-store" }),
          key ? fetch(`${API_V1}/cart?guestKey=${encodeURIComponent(key)}`, { cache: "no-store" }) : Promise.resolve(null),
        ]);
        setGuestKey(key);
        if (methodsRes.ok) {
          const data = (await methodsRes.json()) as MethodsResponse;
          setMethodsConfig(data);
          const firstEnabled = (["MPESA", "CARD", "PAY_ON_DELIVERY"] as PaymentMethodKey[]).find((m) => data.methods[m]?.enabled);
          if (firstEnabled) setSingleMethod(firstEnabled);
        }
        if (cartRes && cartRes.ok) {
          const cartData = (await cartRes.json()) as { items?: CartItem[] } | null;
          setItems(cartData?.items ?? []);
        }
      } catch {
        void toast("error", "Could not load checkout", "Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  const currency = items[0]?.product.currency || methodsConfig?.currency || "KES";
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + itemUnitPrice(item) * item.quantity, 0), [items]);
  const shippingFee = useMemo(() => {
    if (!methodsConfig) return 0;
    const { defaultFee, freeThreshold } = methodsConfig.shipping;
    if (freeThreshold > 0 && subtotal >= freeThreshold) return 0;
    return defaultFee;
  }, [methodsConfig, subtotal]);
  const payableTotal = Math.round((subtotal + shippingFee) * 100) / 100;

  function distributeEvenly(methods: PaymentMethodKey[], total: number, prev: Record<PaymentMethodKey, string>) {
    const next = { ...prev };
    if (methods.length === 0) return next;
    const base = Math.floor((total / methods.length) * 100) / 100;
    let remaining = total;
    methods.forEach((method, index) => {
      if (index === methods.length - 1) next[method] = String(Math.round(remaining * 100) / 100);
      else { next[method] = String(base); remaining -= base; }
    });
    return next;
  }

  function toggleSplitMethod(method: PaymentMethodKey) {
    setSelectedMethods((current) => {
      const exists = current.includes(method);
      if (exists && current.length <= 2) return current;
      const next = exists ? current.filter((m) => m !== method) : [...current, method];
      setSplitAmounts((prev) => distributeEvenly(next, payableTotal, prev));
      return next;
    });
  }

  function fillRemainingFor(targetMethod: PaymentMethodKey) {
    const otherTotal = selectedMethods.filter((m) => m !== targetMethod).reduce((sum, m) => sum + (Number(splitAmounts[m]) || 0), 0);
    const remaining = Math.max(0, Math.round((payableTotal - otherTotal) * 100) / 100);
    setSplitAmounts((prev) => ({ ...prev, [targetMethod]: String(remaining) }));
  }

  const activeMethods = splitMode ? selectedMethods : [singleMethod];
  const needsMpesa = activeMethods.includes("MPESA");
  const splitAllocatedTotal = Math.round(selectedMethods.reduce((sum, m) => sum + (Number(splitAmounts[m]) || 0), 0) * 100) / 100;
  const splitDifference = Math.round((payableTotal - splitAllocatedTotal) * 100) / 100;

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!guestKey) {
      void toast("error", "Session expired", "Your cart session expired. Please add items to your cart again.");
      return;
    }
    if (splitMode && Math.abs(splitDifference) > 0.01) {
      void toast("error", "Split amounts don't match", `Your split payment amounts (${formatMoney(splitAllocatedTotal, currency)}) must equal ${formatMoney(payableTotal, currency)}.`);
      return;
    }
    setSubmitting(true);
    const payments = activeMethods.map((method) => ({
      method,
      ...(splitMode ? { amount: Number(splitAmounts[method]) } : {}),
      ...(method === "MPESA" ? { mpesaPhone: normalizeMpesaPhone((mpesaPhone || phone).trim()) } : {}),
    }));
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestKey,
          ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
          ...(customerEmail.trim() ? { customerEmail: customerEmail.trim() } : {}),
          shippingAddress: {
            recipient: recipient.trim(),
            phone: phone.trim(),
            line1: line1.trim(),
            ...(line2.trim() ? { line2: line2.trim() } : {}),
            county: county.trim(),
            town: town.trim(),
            ...(estate.trim() ? { estate: estate.trim() } : {}),
            ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
          },
          payments,
        }),
      });
      const data = (await response.json()) as {
        message?: string | string[];
        order?: { orderNumber: string };
        orderViewToken?: string;
        nextActions?: {
          card?: { checkoutUrl: string | null; simulated: boolean };
          mpesa?: { paymentId: string; simulated: boolean; message: string };
        };
      };
      if (!response.ok || !data.order || !data.orderViewToken) {
        const msg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        throw new Error(msg || "Checkout could not be completed.");
      }
      window.sessionStorage.setItem(`wildwood_order_${data.order.orderNumber}`, data.orderViewToken);
      // Clear the guest cart so the navbar badge resets to 0
      window.localStorage.removeItem("wildwood_guest_cart");
      window.dispatchEvent(new Event("wildwood-cart-updated"));
      if (!splitMode && singleMethod === "CARD" && data.nextActions?.card?.checkoutUrl) {
        window.location.assign(data.nextActions.card.checkoutUrl);
        return;
      }
      // Show the STK push message briefly before navigating so the user knows to check their phone
      if (data.nextActions?.mpesa?.message) {
        void toast("info", "Check your phone", data.nextActions.mpesa.message);
        await new Promise((resolve) => setTimeout(resolve, 1800));
      }
      router.push(`/checkout/status?order=${encodeURIComponent(data.order.orderNumber)}&token=${encodeURIComponent(data.orderViewToken)}`);
    } catch (reason) {
      void toast("error", "Checkout failed", reason instanceof Error ? reason.message : "Checkout could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="bg-[#f7f8f4] px-5 py-12 text-[#172117]">
        <div className="mx-auto max-w-[1180px]"><p className="text-sm text-[#718071]">Loading checkout...</p></div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="bg-[#f7f8f4] px-5 py-12 text-[#172117]">
        <div className="mx-auto max-w-[1180px]">
          <div className="rounded-[24px] border border-dashed border-[#ccd4c8] bg-white p-8 text-center">
            <h1 className="text-2xl font-bold">Your cart is empty</h1>
            <p className="mt-2 text-sm text-[#647064]">Add products to your cart before checking out.</p>
            <Link href="/shop" className="mt-5 inline-block rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white">Browse products</Link>
          </div>
        </div>
      </main>
    );
  }

  const methodOptions: Array<{ key: PaymentMethodKey; title: string; subtitle: string; Icon: typeof Smartphone }> = [
    {
      key: "MPESA",
      title: "M-Pesa (STK Push)",
      subtitle: methodsConfig?.methods.MPESA.mode === "simulated" ? "Instant prompt to your phone (Dev simulation active)" : "Pay directly from your Safaricom M-Pesa mobile wallet",
      Icon: Smartphone,
    },
    {
      key: "CARD",
      title: "Card (Visa / Mastercard)",
      subtitle: methodsConfig?.methods.CARD.mode === "simulated" ? "Secure card payment via Stripe (Dev simulation active)" : "Pay securely by credit or debit card via Stripe",
      Icon: CreditCard,
    },
    { key: "PAY_ON_DELIVERY", title: "Pay on Delivery", subtitle: "Pay by cash or M-Pesa when your order is delivered", Icon: Banknote },
  ];

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Checkout</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Delivery &amp; payment</h1>
          </div>
          <Link href="/cart" className="text-sm font-semibold text-[#173f35] hover:underline">← Back to cart</Link>
        </div>

        <form onSubmit={submitCheckout} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">

            {/* ── 1. Delivery details ── */}
            <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
              <h2 className="text-lg font-bold">1. Delivery details</h2>

              {/* ── Saved address picker ── */}
              {shippingAddresses.length > 0 && (
                <div className="mt-4">
                  {addressMode === "pick" ? (
                    <>
                      <p className="mb-3 text-sm text-[#536154]">Select a saved address or add a new one.</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {shippingAddresses.map((addr) => {
                          const isSelected = selectedAddressId === addr.id;
                          return (
                            // div instead of button to avoid nested <button> (Edit lives inside)
                            <div
                              key={addr.id}
                              role="button"
                              tabIndex={0}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedAddressId(addr.id);
                                applyAddress(addr);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedAddressId(addr.id);
                                  applyAddress(addr);
                                }
                              }}
                              className={[
                                "relative flex w-full cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition",
                                isSelected
                                  ? "border-[#173f35] bg-[#f4f8f3] ring-1 ring-[#173f35]"
                                  : "border-[#dfe4dc] bg-white hover:border-[#b7c4b7]",
                              ].join(" ")}
                            >
                              {/* Selected tick */}
                              <span className={[
                                "absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full border",
                                isSelected ? "border-[#173f35] bg-[#173f35] text-white" : "border-[#cfd7cb] bg-white",
                              ].join(" ")}>
                                {isSelected && <Check size={11} strokeWidth={3} />}
                              </span>

                              {addr.isDefault && (
                                <span className="mb-1.5 rounded-full bg-[#173f35] px-2 py-0.5 text-[10px] font-bold text-white">
                                  Default
                                </span>
                              )}
                              <p className="pr-6 text-sm font-bold text-[#172117]">{addr.recipient}</p>
                              <p className="mt-0.5 text-xs text-[#536154]">{addr.phone}</p>
                              <p className="mt-0.5 flex items-start gap-1 text-xs text-[#718071]">
                                <MapPin size={11} className="mt-0.5 shrink-0 text-[#9aaa9a]" />
                                {addressSummary(addr)}
                              </p>

                              {/* Edit button — real button, no nesting issue */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedAddressId(addr.id);
                                  applyAddress(addr);
                                  setAddressMode("edit");
                                }}
                                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#173f35] hover:underline"
                              >
                                <Pencil size={11} /> Edit
                              </button>
                            </div>
                          );
                        })}

                        {/* Add new address card */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(null);
                            setRecipient([initialCustomer?.firstName, initialCustomer?.lastName].filter(Boolean).join(" "));
                            setPhone(initialCustomer?.phone ?? "");
                            setCounty("Nairobi"); setTown("Nairobi");
                            setEstate(""); setLine1(""); setLine2(""); setPostalCode("");
                            setAddressMode("edit");
                          }}
                          className="flex min-h-[100px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-4 text-sm font-semibold text-[#718071] transition hover:border-[#173f35] hover:text-[#173f35]"
                        >
                          <Plus size={16} />
                          Add new address
                        </button>
                      </div>
                    </>
                  ) : (
                    /* Back to saved addresses link */
                    <button
                      type="button"
                      onClick={() => setAddressMode("pick")}
                      className="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-[#173f35] hover:underline"
                    >
                      ← Back to saved addresses
                    </button>
                  )}
                </div>
              )}

              {/* ── Delivery form (shown in edit mode or when no saved addresses) ── */}
              {(addressMode === "edit" || shippingAddresses.length === 0) && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-[#354536]">
                    Recipient full name
                    <input required minLength={2} maxLength={100} value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="e.g. Amina Kariuki" className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536]">
                    Contact phone number
                    <input
                      required type="tel" minLength={7} maxLength={30} value={phone}
                      onChange={(e) => { setPhone(e.target.value); if (!mpesaPhone) setMpesaPhone(e.target.value); }}
                      onBlur={(e) => { const n = normalizeMpesaPhone(e.target.value.trim()); if (!mpesaPhone || mpesaPhone === e.target.value) setMpesaPhone(n); }}
                      placeholder="0712 345 678" className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536] sm:col-span-2">
                    Email address <span className="font-normal text-[#718071]">(for order updates &amp; card receipt)</span>
                    <input type="email" maxLength={254} value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
                  </label>
                  {!initialCustomer && (
                    <p className="text-xs text-[#718071] sm:col-span-2">
                      <a href="/login?next=/checkout" className="font-semibold text-[#173f35] underline underline-offset-2">Sign in</a> to save this order to your account.
                    </p>
                  )}
                  <label className="block text-sm font-semibold text-[#354536]">
                    County
                    <input required minLength={2} maxLength={100} value={county} onChange={(e) => setCounty(e.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536]">
                    Town / City
                    <input required minLength={2} maxLength={100} value={town} onChange={(e) => setTown(e.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536]">
                    Estate / Area <span className="font-normal text-[#718071]">(optional)</span>
                    <input maxLength={100} value={estate} onChange={(e) => setEstate(e.target.value)} placeholder="Kilimani, Westlands..." className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536]">
                    Postal code <span className="font-normal text-[#718071]">(optional)</span>
                    <input maxLength={20} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536] sm:col-span-2">
                    Street address / Building / Delivery instructions
                    <input required minLength={3} maxLength={200} value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Street name, house or office number" className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#354536] sm:col-span-2">
                    Apartment / Landmark <span className="font-normal text-[#718071]">(optional)</span>
                    <input maxLength={200} value={line2} onChange={(e) => setLine2(e.target.value)} className={inputClass} />
                  </label>
                </div>
              )}

              {/* Selected address summary (pick mode) */}
              {addressMode === "pick" && selectedAddressId && (() => {
                const a = shippingAddresses.find((x) => x.id === selectedAddressId);
                if (!a) return null;
                return (
                  <div className="mt-4 rounded-xl bg-[#f4f8f3] border border-[#c9ddca] px-4 py-3 text-sm text-[#315a43]">
                    <p className="font-semibold">Delivering to: {a.recipient}</p>
                    <p className="mt-0.5 text-xs">{a.phone} · {addressSummary(a)}</p>
                    <label className="mt-3 block text-sm font-semibold text-[#354536]">
                      Email address <span className="font-normal text-[#718071]">(for order updates)</span>
                      <input type="email" maxLength={254} value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
                    </label>
                  </div>
                );
              })()}
            </section>

            {/* ── 2. Payment method ── */}
            <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">2. Payment method</h2>
                <button
                  type="button"
                  onClick={() => { const next = !splitMode; setSplitMode(next); if (next) setSplitAmounts((prev) => distributeEvenly(selectedMethods, payableTotal, prev)); }}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition ${splitMode ? "border-[#173f35] bg-[#173f35] text-white" : "border-[#cfd7cb] text-[#173f35] hover:border-[#173f35]"}`}
                >
                  <Layers size={14} aria-hidden="true" />
                  {splitMode ? "Using multiple methods" : "Split across multiple methods"}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {methodOptions.map(({ key, title, subtitle, Icon }) => {
                  const enabled = methodsConfig?.methods[key]?.enabled ?? true;
                  const active = splitMode ? selectedMethods.includes(key) : singleMethod === key;
                  return (
                    <div key={key} className={`rounded-2xl border p-4 transition ${!enabled ? "cursor-not-allowed border-[#e5e9e2] bg-[#fafbf8] opacity-60" : active ? "border-[#173f35] bg-[#f4f8f3]" : "border-[#dfe4dc] bg-white hover:border-[#b7c4b7]"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" disabled={!enabled} onClick={() => splitMode ? toggleSplitMethod(key) : setSingleMethod(key)} className="flex flex-1 items-start gap-3 text-left">
                          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-${splitMode ? "md" : "full"} border ${active ? "border-[#173f35] bg-[#173f35] text-white" : "border-[#b8c4b8] bg-white"}`}>
                            {active && <Check size={12} aria-hidden="true" />}
                          </span>
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#173f35] shadow-xs"><Icon size={18} aria-hidden="true" /></span>
                          <span>
                            <span className="block text-sm font-bold text-[#172117]">{title}</span>
                            <span className="mt-0.5 block text-xs text-[#647064]">{enabled ? subtitle : "Currently unavailable"}</span>
                          </span>
                        </button>
                        {splitMode && active && (
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#647064]">{currency}</span>
                              <input type="number" min={1} step="0.01" required value={splitAmounts[key]} onChange={(e) => setSplitAmounts((prev) => ({ ...prev, [key]: e.target.value }))} aria-label={`${title} amount`} className="w-28 rounded-xl border border-[#cfd7cb] bg-white px-3 py-2 text-right text-sm font-bold outline-none focus:border-[#173f35]" />
                            </div>
                            <button type="button" onClick={() => fillRemainingFor(key)} className="text-[11px] font-semibold text-[#173f35] hover:underline">Fill remaining</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {splitMode && (
                <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold ${Math.abs(splitDifference) <= 0.01 ? "border border-[#c9ddca] bg-[#f0f7ef] text-[#315a43]" : "border border-[#eadfca] bg-[#fff9eb] text-[#765b24]"}`}>
                  <span>Allocated: {formatMoney(splitAllocatedTotal, currency)} / {formatMoney(payableTotal, currency)}</span>
                  <span>{Math.abs(splitDifference) <= 0.01 ? "Split total matches order total" : splitDifference > 0 ? `Remaining to allocate: ${formatMoney(splitDifference, currency)}` : `Over-allocated by ${formatMoney(Math.abs(splitDifference), currency)}`}</span>
                </div>
              )}

              {needsMpesa && (
                <div className="mt-4 rounded-2xl border border-[#dfe4dc] bg-[#f7f8f4] p-4">
                  <label className="block text-sm font-semibold text-[#354536]">
                    M-Pesa phone number
                    <input
                      required type="tel" value={mpesaPhone}
                      onChange={(e) => setMpesaPhone(e.target.value)}
                      onBlur={(e) => { const n = normalizeMpesaPhone(e.target.value.trim()); if (n !== e.target.value.trim()) setMpesaPhone(n); }}
                      placeholder="0712345678 or 254712345678" className={inputClass}
                    />
                  </label>
                  <p className="mt-2 text-xs text-[#647064]">
                    Enter your Safaricom number. We accept <span className="font-mono">0712 345 678</span>, <span className="font-mono">+254712345678</span> or <span className="font-mono">254712345678</span>.
                  </p>
                </div>
              )}
            </section>

            {/* ── 3. Coupon ── */}
            <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6">
              <h2 className="text-lg font-bold">3. Coupon code <span className="text-sm font-normal text-[#718071]">(optional)</span></h2>
              <div className="mt-4">
                <input type="text" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" maxLength={40} className="w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 text-sm font-bold uppercase outline-none focus:border-[#173f35]" />
              </div>
            </section>
          </div>

          {/* ── Order summary sidebar ── */}
          <aside className="h-fit rounded-[24px] border border-[#dfe4dc] bg-white p-6">
            <h2 className="text-lg font-bold">Order summary</h2>
            <ul className="mt-4 divide-y divide-[#edf0ea] border-b border-[#edf0ea] pb-3 text-sm">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-semibold text-[#172117]">{item.product.name}</p>
                    <p className="text-xs text-[#718071]">Qty {item.quantity}{item.variant ? ` · ${item.variant.name}` : ""}</p>
                  </div>
                  <span className="shrink-0 font-bold text-[#173f35]">{formatMoney(itemUnitPrice(item) * item.quantity, currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-[#647064]">Subtotal</dt><dd className="font-semibold">{formatMoney(subtotal, currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#647064]">Shipping</dt><dd className="font-semibold">{shippingFee === 0 ? "Free" : formatMoney(shippingFee, currency)}</dd></div>
              <div className="flex justify-between border-t border-[#edf0ea] pt-3 text-base font-bold"><dt>Total</dt><dd className="text-[#173f35]">{formatMoney(payableTotal, currency)}</dd></div>
            </dl>
            <button type="submit" disabled={submitting} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70">
              <Lock size={15} aria-hidden="true" />
              {submitting ? "Processing order..." : "Place order & pay"}
            </button>
          </aside>
        </form>
      </div>
    </main>
  );
}
