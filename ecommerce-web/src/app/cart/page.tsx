"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { API_V1, mediaUrl } from "@/lib/api";

type CartItem = {
  id: string;
  quantity: number;
  availableStock: number;
  product: {
    id: string;
    name: string;
    slug: string;
    regularPrice: string | null;
    salePrice: string | null;
    currency?: string;
    images?: { url: string; altText?: string | null }[];
  };
  variant?: {
    id: string;
    name: string;
    regularPrice: string;
    salePrice: string | null;
  } | null;
};

function itemUnitPrice(item: CartItem): number {
  const raw = item.variant
    ? (item.variant.salePrice ?? item.variant.regularPrice)
    : (item.product.salePrice ?? item.product.regularPrice);
  return Number(raw ?? 0);
}

function formatMoney(amount: number, currency = "KES") {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

const swalTheme = {
  confirmButtonColor: "#173f35",
  cancelButtonColor: "#6b7280",
  customClass: {
    popup: "rounded-2xl font-sans text-[#172117]",
    confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
    cancelButton: "rounded-full px-6 py-2.5 text-sm font-bold",
    denyButton: "rounded-full px-6 py-2.5 text-sm font-bold",
  },
};

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey) { queueMicrotask(() => setLoading(false)); return; }
    fetch(`${API_V1}/cart?guestKey=${encodeURIComponent(guestKey)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((cart) => setItems((cart as { items?: CartItem[] } | null)?.items ?? []))
      .catch(() => void Swal.fire({ ...swalTheme, icon: "error", title: "Oops!", text: "Could not load your cart. Please refresh." }))
      .finally(() => setLoading(false));
  }, []);

  async function updateQuantity(itemId: string, nextQty: number) {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey || nextQty < 1) return;
    setBusyId(itemId);
    try {
      const res = await fetch(`${API_V1}/cart/${encodeURIComponent(itemId)}?guestKey=${encodeURIComponent(guestKey)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: nextQty }),
      });
      if (!res.ok) {
        const body = (await res.json()) as { message?: string | string[] };
        throw new Error(Array.isArray(body.message) ? body.message.join(", ") : (body.message ?? "Could not update quantity."));
      }
      setItems((cur) => cur.map((i) => i.id === itemId ? { ...i, quantity: nextQty } : i));
      window.dispatchEvent(new Event("wildwood-cart-updated"));
      void Swal.fire({ ...swalTheme, icon: "success", text: "Cart updated.", timer: 1500, showConfirmButton: false, toast: true, position: "top-end" });
    } catch (e) {
      void Swal.fire({ ...swalTheme, icon: "error", title: "Could not update", text: e instanceof Error ? e.message : "Try again." });
    } finally { setBusyId(null); }
  }

  async function confirmRemove(item: CartItem) {
    const result = await Swal.fire({
      ...swalTheme,
      title: "Remove item?",
      html: `Remove <strong>${item.product.name}</strong> from your cart?`,
      icon: "warning",
      showConfirmButton: true,
      showDenyButton: true,
      confirmButtonText: "Remove",
      denyButtonText: "Keep it",
      reverseButtons: true,
    });
    if (result.isConfirmed) await removeItem(item.id, item.product.name);
  }

  async function removeItem(itemId: string, name: string) {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey) return;
    setBusyId(itemId);
    try {
      const res = await fetch(`${API_V1}/cart/${encodeURIComponent(itemId)}?guestKey=${encodeURIComponent(guestKey)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove item.");
      setItems((cur) => cur.filter((i) => i.id !== itemId));
      window.dispatchEvent(new Event("wildwood-cart-updated"));
      void Swal.fire({ ...swalTheme, icon: "success", text: `${name} removed from cart.`, timer: 2000, showConfirmButton: false, toast: true, position: "top-end" });
    } catch {
      void Swal.fire({ ...swalTheme, icon: "error", title: "Could not remove", text: "Something went wrong. Please try again." });
    } finally { setBusyId(null); }
  }

  const currency = items[0]?.product.currency ?? "KES";
  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal  = items.reduce((s, i) => s + itemUnitPrice(i) * i.quantity, 0);

  /* ── Loading skeleton ── */
  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f8f4] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-[1100px]">
          <div className="mb-6 h-9 w-48 animate-pulse rounded-xl bg-[#e5e9e2]" />
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-3">
              {[1,2,3].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl bg-[#e5e9e2]" />)}
            </div>
            <div className="h-64 animate-pulse rounded-2xl bg-[#e5e9e2]" />
          </div>
        </div>
      </main>
    );
  }

  /* ── Empty cart ── */
  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-[#f7f8f4] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-6 grid h-24 w-24 place-items-center rounded-full bg-[#edf1e9]">
            <ShoppingBag size={40} className="text-[#718071]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold">Your cart is empty</h1>
          <p className="mt-2 text-sm text-[#718071]">Looks like you haven&apos;t added anything yet.</p>
          <Link href="/shop" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#173f35] px-8 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d]">
            Start Shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8f4] px-4 py-6 text-[#172117] sm:px-6">
      <div className="mx-auto max-w-[1100px]">

        {/* ── Page title ── */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Shopping cart
            <span className="ml-2 text-base font-normal text-[#718071]">({totalQty} {totalQty === 1 ? "item" : "items"})</span>
          </h1>
          <Link href="/shop" className="text-sm font-semibold text-[#173f35] hover:underline">
            ← Continue shopping
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">

          {/* ── Cart items ── */}
          <div className="space-y-3">
            {items.map((item) => {
              const unitPrice  = itemUnitPrice(item);
              const lineTotal  = unitPrice * item.quantity;
              const image      = item.product.images?.[0];
              const isBusy     = busyId === item.id;
              const itemCur    = item.product.currency ?? currency;

              return (
                <article
                  key={item.id}
                  className="group flex items-center gap-3 rounded-2xl border border-[#dfe4dc] bg-white p-3 shadow-sm transition hover:shadow-md sm:gap-4 sm:p-4"
                >
                  {/* ── Thumbnail ── */}
                  <Link
                    href={`/products/${encodeURIComponent(item.product.slug)}`}
                    className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#edf1e9] sm:h-20 sm:w-20"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {image ? (
                      <Image
                        src={mediaUrl(image.url)}
                        alt={image.altText ?? item.product.name}
                        fill unoptimized sizes="80px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs font-bold text-[#718071]">W</span>
                    )}
                  </Link>

                  {/* ── Info ── */}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${encodeURIComponent(item.product.slug)}`}
                      className="line-clamp-2 text-sm font-bold leading-snug text-[#172117] hover:text-[#173f35]"
                    >
                      {item.product.name}
                    </Link>
                    {item.variant && (
                      <p className="mt-0.5 text-xs text-[#718071]">{item.variant.name}</p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-[#536154]">
                      {formatMoney(unitPrice, itemCur)} each
                    </p>

                    {/* ── Controls row (mobile: below name; desktop: same row) ── */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {/* Qty stepper */}
                      <div className="inline-flex items-center rounded-full border border-[#dfe4dc] bg-[#f7f8f4]">
                        <button
                          type="button"
                          disabled={isBusy || item.quantity <= 1}
                          onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="grid h-7 w-7 place-items-center rounded-full text-[#173f35] transition hover:bg-white disabled:opacity-40"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="min-w-6 text-center text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={isBusy || item.quantity >= item.availableStock}
                          onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="grid h-7 w-7 place-items-center rounded-full text-[#173f35] transition hover:bg-white disabled:opacity-40"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      {/* Line total + remove */}
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#173f35]">
                          {formatMoney(lineTotal, itemCur)}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void confirmRemove(item)}
                          aria-label={`Remove ${item.product.name}`}
                          className="grid h-7 w-7 place-items-center rounded-full text-[#c0392b] transition hover:bg-red-50 disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* ── Order summary ── */}
          <aside className="h-fit rounded-2xl border border-[#dfe4dc] bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <h2 className="text-base font-bold">Order summary</h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-[#536154]">
                <dt>Subtotal ({totalQty} {totalQty === 1 ? "item" : "items"})</dt>
                <dd className="font-semibold text-[#172117]">{formatMoney(subtotal, currency)}</dd>
              </div>
              <div className="flex justify-between text-[#536154]">
                <dt>Shipping</dt>
                <dd className="font-semibold text-[#172117]">Calculated at checkout</dd>
              </div>
            </dl>

            <div className="my-4 border-t border-[#edf0ea]" />

            <div className="flex justify-between text-base font-bold">
              <span>Estimated total</span>
              <span className="text-[#173f35]">{formatMoney(subtotal, currency)}</span>
            </div>

            {/* Payment method pills */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {["M-Pesa", "Card", "Pay on Delivery"].map((m) => (
                <span key={m} className="rounded-full border border-[#dfe4dc] bg-[#f7f8f4] px-2.5 py-1 text-[10px] font-semibold text-[#536154]">
                  {m}
                </span>
              ))}
            </div>

            <Link
              href="/checkout"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#173f35] py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d]"
            >
              Proceed to checkout →
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
