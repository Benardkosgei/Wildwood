"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

export default function DeleteProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/products/admin/product/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load product.");
        const text = await response.text();
        if (!text) throw new Error("Product not found.");
        return JSON.parse(text) as { name: string } | null;
      })
      .then((product) => {
        if (!product) throw new Error("Product not found.");
        if (active) setName(product.name);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load product.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  async function permanentDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await adminFetch(`${API_V1}/products/${id}/permanent`, { method: "DELETE" });
      if (!response.ok) {
        const text = await response.text();
        let message = "Could not delete product.";
        if (text) {
          try {
            const body = JSON.parse(text) as { message?: string | string[] };
            if (body.message) message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
          } catch { /* use default message */ }
        }
        throw new Error(message);
      }
      router.push("/admin/products");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Products</p>
      <h1 className="mt-1 text-3xl font-bold">Delete product</h1>
      <form onSubmit={permanentDelete} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
        {loading ? (
          <p className="text-sm text-[#718071]">Loading product…</p>
        ) : (
          <>
            <p className="text-sm leading-6 text-[#536154]">
              Permanently delete{" "}
              <span className="font-bold text-[#172117]">{name || "this product"}</span>?
              This removes the product, all its images, and its entire history. This cannot be undone.
            </p>
            {notice && (
              <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {notice}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Link
                href={`/admin/products`}
                className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={busy || !name}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
