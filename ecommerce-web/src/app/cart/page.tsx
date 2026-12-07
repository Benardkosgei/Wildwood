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

/** Shared SweetAlert2 theme that matches the Wildwood brand colours. */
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
    if (!guestKey) {
      queueMicrotask(() => setLoading(false));
      return;
    }
    fetch(`${API_V1}/cart?guestKey=${encodeURIComponent(guestKey)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((cart) => setItems((cart as { items?: CartItem[] } | null)?.items ?? []))
      .catch(() =>
        void Swal.fire({
          ...swalTheme,
          icon: "error",
          title: "Oops!",
          text: "Could not load your cart right now. Please refresh the page.",
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  async function updateQuantity(itemId: string, nextQuantity: number) {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey || nextQuantity < 1) return;
    setBusyId(itemId);
    try {
      const response = await fetch(
        `${API_V1}/cart/${encodeURIComponent(itemId)}?guestKey=${encodeURIComponent(guestKey)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: nextQuantity }),
        },
      );
      if (!response.ok) {
        const body = (await response.json()) as { message?: string | string[] };
        const msg = Array.isArray(body.message)
          ? body.message.join(", ")
          : (body.message ?? "Could not update quantity.");
        throw new Error(msg);
      }
      setItems((current) =>
        current.map((item) =>
          item.id === itemId ? { ...item, quantity: nextQuantity } : item,
        ),
      );
      void Swal.fire({
        ...swalTheme,
        icon: "success",
        // title: "Cart updated",
        text: "Cart successfully updated.",
        timer: 1800,
        showConfirmButton: false,
        toast: true,
        position: "top-end",
      });
    } catch (reason) {
      void Swal.fire({
        ...swalTheme,
        icon: "error",
        title: "Could not update",
        text: reason instanceof Error ? reason.message : "Could not update quantity.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove(item: CartItem) {
    const result = await Swal.fire({
      ...swalTheme,
      title: "Remove item?",
      html: `Do you really want to remove item from your cart?`,
      icon: "warning",
      showConfirmButton: true,
      showDenyButton: true,
      showCancelButton: false,
      confirmButtonText: "Remove item",
      denyButtonText: "Save for later",
      denyButtonColor: "#a16207",
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      await removeItem(item.id, item.product.name);
    } else if (result.isDenied) {
      // "Save for later" — dismiss silently for now (wishlist integration is a future step)
      void Swal.fire({
        ...swalTheme,
        icon: "info",
        title: "Saved for later",
        // text: `${item.product.name} has been kept in your cart. Sign in to save items to your wishlist.`,
        timer: 2500,
        showConfirmButton: false,
        toast: true,
        position: "top-end",
      });
    }
  }

  async function removeItem(itemId: string, productName: string) {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey) return;
    setBusyId(itemId);
    try {
      const response = await fetch(
        `${API_V1}/cart/${encodeURIComponent(itemId)}?guestKey=${encodeURIComponent(guestKey)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("Could not remove item.");
      setItems((current) => current.filter((i) => i.id !== itemId));
      window.dispatchEvent(new Event("wildwood-cart-updated"));
      void Swal.fire({
        ...swalTheme,
        icon: "success",
        // title: "Item removed",
        text: `Product was removed from cart`,
        timer: 2000,
        showConfirmButton: false,
        toast: true,
        position: "top-end",
      });
    } catch {
      void Swal.fire({
        ...swalTheme,
        icon: "error",
        title: "Could not remove",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  const currency = items[0]?.product.currency ?? "KES";
  const subtotal = items.reduce((sum, item) => sum + itemUnitPrice(item) * item.quantity, 0);

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <h1 className="mt-6 text-4xl font-bold tracking-tight">Shopping cart</h1>

        {loading ? (
          <p className="mt-6 text-[#718071]">Loading cart...</p>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-[24px] border border-dashed border-[#ccd4c8] bg-white p-10 text-center">
            <ShoppingBag size={36} className="mx-auto text-[#718071]" aria-hidden="true" />
            <p className="mt-3 text-base font-semibold text-[#718071]">Your cart is empty.</p>
            <p className="mt-1 text-sm text-[#9aaa9a]">
              Looks like you haven&apos;t added anything yet.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-block rounded-full bg-[#173f35] px-8 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-3">
              {items.map((item) => {
                const unitPrice = itemUnitPrice(item);
                const image = item.product.images?.[0];
                const isBusy = busyId === item.id;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 rounded-2xl border border-[#dfe4dc] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
                  >
                    <Link
                      href={`/products/${encodeURIComponent(item.product.slug)}`}
                      className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#edf1e9]"
                    >
                      {image ? (
                        <Image
                          src={mediaUrl(image.url)}
                          alt={image.altText ?? item.product.name}
                          fill
                          unoptimized
                          sizes="96px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-xs font-bold text-[#718071]">
                          Wildwood
                        </span>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${encodeURIComponent(item.product.slug)}`}
                        className="text-base font-bold text-[#172117] hover:underline"
                      >
                        {item.product.name}
                      </Link>
                      {item.variant && (
                        <p className="mt-0.5 text-xs text-[#718071]">{item.variant.name}</p>
                      )}
                      <p className="mt-1 text-sm font-semibold text-[#173f35]">
                        {formatMoney(unitPrice, item.product.currency ?? currency)} each
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-full border border-[#cfd7cb] bg-[#f7f8f4] p-1">
                        <button
                          type="button"
                          disabled={isBusy || item.quantity <= 1}
                          onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.product.name}`}
                          className="grid h-8 w-8 place-items-center rounded-full text-[#173f35] transition hover:bg-white disabled:opacity-40"
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy || item.quantity >= item.availableStock}
                          onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.product.name}`}
                          className="grid h-8 w-8 place-items-center rounded-full text-[#173f35] transition hover:bg-white disabled:opacity-40"
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>

                      <p className="min-w-24 text-right text-sm font-bold text-[#173f35]">
                        {formatMoney(
                          unitPrice * item.quantity,
                          item.product.currency ?? currency,
                        )}
                      </p>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void confirmRemove(item)}
                        aria-label={`Remove ${item.product.name} from cart`}
                        className="grid h-9 w-9 place-items-center rounded-full text-[#9a3e36] transition hover:bg-red-50 disabled:opacity-40"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="h-fit rounded-[24px] border border-[#dfe4dc] bg-white p-6">
              <h2 className="text-lg font-bold">Order summary</h2>
              <dl className="mt-4 space-y-3 border-b border-[#edf0ea] pb-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#647064]">
                    Items ({items.reduce((sum, i) => sum + i.quantity, 0)})
                  </dt>
                  <dd className="font-semibold">{formatMoney(subtotal, currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#647064]">Payment options</dt>
                  <dd className="text-right text-xs font-semibold text-[#173f35]">
                    M-Pesa · Card · Pay on Delivery
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex justify-between text-base font-bold">
                <span>Subtotal</span>
                <span className="text-[#173f35]">{formatMoney(subtotal, currency)}</span>
              </div>
              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d]"
              >
                Proceed to checkout
              </Link>
              <Link
                href="/shop"
                className="mt-3 flex w-full items-center justify-center rounded-full border border-[#cfd7cb] px-6 py-3 text-sm font-bold text-[#173f35] transition hover:border-[#173f35]"
              >
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
