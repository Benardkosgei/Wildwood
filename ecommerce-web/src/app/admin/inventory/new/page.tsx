"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type ProductOption = {
  id: string;
  name: string;
  sku: string;
  variants: Array<{ id: string; name: string; sku: string }>;
};

export default function NewInventoryPage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [itemKey, setItemKey] = useState("");
  const [warehouse, setWarehouse] = useState("MAIN");
  const [quantity, setQuantity] = useState("0");
  const [reason, setReason] = useState("Opening stock");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      try {
        const response = await fetch(`${API_V1}/inventory/options`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load products.");
        }
        const result = await response.json() as ProductOption[];
        if (active) {
          const list = Array.isArray(result) ? result : [];
          setProducts(list);
          const first = list[0];
          if (first) setItemKey(`product:${first.id}`);
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load products.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProducts();
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [kind, id] = itemKey.split(":");
    if (!id) {
      setNotice("Select a product or variant.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/inventory`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          ...(kind === "variant" ? { variantId: id } : { productId: id }),
          warehouse,
          quantity: Number(quantity),
          reason,
        }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not create inventory record.");
      }
      const record = await response.json() as { id: string };
      router.push(`/admin/inventory/${record.id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create inventory record.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[900px] px-5 py-8 lg:px-8">
      <Link href="/admin/inventory" className="text-sm font-semibold text-[#536154] hover:underline">← Back to inventory</Link>
      <p className="mt-4 text-sm font-bold text-[#718071]">Stock management</p>
      <h1 className="mt-1 text-3xl font-bold">Add inventory record</h1>
      <p className="mt-2 text-sm text-[#718071]">Choose a product, warehouse, and opening quantity. Opening stock is recorded in the movement history.</p>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading products…</p>
      ) : (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold sm:col-span-2">
              Product or variant
              <select
                required
                value={itemKey}
                onChange={(event) => setItemKey(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3"
              >
                <option value="">Choose an item</option>
                {products.map((product) => (
                  <optgroup key={product.id} label={`${product.name} (${product.sku})`}>
                    <option value={`product:${product.id}`}>{product.name} · Base stock</option>
                    {product.variants.map((variant) => (
                      <option key={variant.id} value={`variant:${variant.id}`}>{variant.name} · {variant.sku}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Warehouse
              <input required maxLength={80} value={warehouse} onChange={(event) => setWarehouse(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
            </label>
            <label className="text-sm font-semibold">
              Opening quantity
              <input required type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              Reason
              <input required minLength={2} maxLength={250} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
            </label>
          </div>
          {!products.length && !notice && <p className="mt-4 text-sm text-[#718071]">No products are available for inventory tracking.</p>}
          {notice && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Link href="/admin/inventory" className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">Cancel</Link>
            <button disabled={busy || !products.length} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Creating…" : "Add inventory"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
