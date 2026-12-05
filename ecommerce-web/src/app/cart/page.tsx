"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";

type CartItem = {
  id: string;
  quantity: number;
  product: { id: string; name: string; slug: string; regularPrice: string | null; salePrice: string | null };
};

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey) {
      queueMicrotask(() => setLoading(false));
      return;
    }
    fetch(`${API_V1}/cart?guestKey=${encodeURIComponent(guestKey)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((cart) => setItems(cart?.items ?? []))
      .finally(() => setLoading(false));
  }, []);

  async function removeItem(itemId: string) {
    const guestKey = window.localStorage.getItem("wildwood_guest_cart");
    if (!guestKey) return;
    await fetch(`${API_V1}/cart/${itemId}?guestKey=${encodeURIComponent(guestKey)}`, {
      method: "DELETE",
    });
    setItems((current) => current.filter((item) => item.id !== itemId));
  }

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <h1 className="mt-10 text-4xl font-bold">Shopping cart</h1>
        {loading ? (
          <p className="mt-6 text-[#718071]">Loading cart...</p>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-8">
            <p className="text-[#718071]">Your cart is empty.</p>
            <Link href="/shop" className="mt-4 inline-block rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white">
              Browse products
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {items.map((item) => (
              <article key={item.id} className="flex items-center justify-between rounded-2xl border border-[#dfe4dc] bg-white p-5">
                <div>
                  <Link href={`/products/${item.product.slug}`} className="font-bold hover:underline">
                    {item.product.name}
                  </Link>
                  <p className="mt-1 text-sm text-[#718071]">Quantity: {item.quantity}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="text-sm font-bold text-[#9a3e36]"
                >
                  Remove
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
