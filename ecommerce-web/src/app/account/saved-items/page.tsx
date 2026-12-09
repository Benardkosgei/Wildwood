"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, BookmarkX } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { API_V1 } from "@/lib/api";
import { toast } from "@/lib/swal";

type SavedItem = {
  id: string;
  product: {
    id: string;
    name: string;
    slug: string;
    regularPrice: string | null;
    salePrice: string | null;
    images: { url: string; altText: string | null }[];
    category: { name: string; slug: string } | null;
  };
};

export default function CustomerSavedItemsPage() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const [itemsRes, settingsRes] = await Promise.all([
        fetch("/api/auth/saved-items", { cache: "no-store" }),
        fetch(`${API_V1}/store-settings/public`, { cache: "no-store" }),
      ]);

      if (itemsRes.ok) {
        const data = (await itemsRes.json()) as SavedItem[];
        setItems(Array.isArray(data) ? data : []);
      }
      if (settingsRes.ok) {
        const s = (await settingsRes.json()) as { whatsappNumber: string | null };
        setWhatsappNumber(s.whatsappNumber ?? null);
      }
    } catch {
      // silently ignore — items stay as-is
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  // Re-fetch when another component fires the saved-items-updated event
  useEffect(() => {
    const handler = () => { void loadItems(); };
    window.addEventListener("wildwood-saved-items-updated", handler);
    return () => window.removeEventListener("wildwood-saved-items-updated", handler);
  }, [loadItems]);

  async function removeItem(id: string, name: string) {
    setRemovingId(id);
    try {
      const response = await fetch(`/api/auth/saved-items/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not remove item.");
      setItems((prev) => prev.filter((i) => i.id !== id));
      window.dispatchEvent(new Event("wildwood-saved-items-updated"));
      void toast("success", `Removed Successfully`);
    } catch {
      void toast("error", "Could not remove", "Please try again.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">
          Customer account
        </p>
        <h1 className="mt-2 text-3xl font-bold">
          Saved items
          {items.length > 0 && (
            <span className="ml-3 rounded-full bg-[#edf1e9] px-3 py-1 text-base font-bold text-[#315a43]">
              {items.length}
            </span>
          )}
        </h1>
        <p className="mt-2 text-sm text-[#718071]">Products you want to keep close.</p>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-[22px] bg-[#edf1e9]" />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="group/card relative">
              <ProductCard
                id={item.product.id}
                name={item.product.name}
                slug={item.product.slug}
                price={item.product.salePrice ?? item.product.regularPrice}
                category={item.product.category?.name ?? ""}
                image={item.product.images[0] ?? null}
                whatsappNumber={whatsappNumber}
              />

              {/* Remove button — mirrors the save-icon overlay on the right */}
              <button
                type="button"
                disabled={removingId === item.id}
                onClick={() => void removeItem(item.id, item.product.name)}
                aria-label={`Remove ${item.product.name} from saved items`}
                className={[
                  /* position: top-left of the image, same inset as the save heart */
                  "absolute left-2.5 top-2.5 z-10",
                  /* pill shape, backdrop matches the heart button */
                  "flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5",
                  "text-xs font-semibold text-[#9a3e36] shadow backdrop-blur-sm",
                  "transition-all duration-200 hover:bg-white hover:text-[#7a2e28]",
                  "disabled:cursor-wait disabled:opacity-60",
                  /* on desktop: hidden until hovered; on touch/mobile: always visible */
                  "opacity-100 translate-y-0",
                  "sm:opacity-0 sm:-translate-y-1",
                  "sm:group-hover/card:opacity-100 sm:group-hover/card:translate-y-0",
                ].join(" ")}
              >
                {removingId === item.id ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#9a3e36] border-t-transparent" aria-hidden="true" />
                ) : (
                  <BookmarkX size={14} aria-hidden="true" />
                )}
                <span>{removingId === item.id ? "Removing…" : "Remove item"}</span>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-10 text-center">
          <Heart size={32} className="mx-auto text-[#718071]" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold">No saved items yet</h2>
          <p className="mt-2 text-sm text-[#718071]">
            Save products from their pages to find them here.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
          >
            Explore products
          </Link>
        </section>
      )}
    </div>
  );
}
