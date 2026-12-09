"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

type Category = {
  id: string;
  name: string;
  slug: string;
  products?: { id: string; name: string; sku: string; status: string }[];
};

export default function CategoryDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/categories/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? "Category not found." : "Could not load category.");
        return response.json() as Promise<Category | null>;
      })
      .then((data) => {
        if (active) setCategory(data);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load category.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Categories</p>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading category…</p>
      ) : error || !category ? (
        <div className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <p role="alert" className="text-sm text-red-700">{error || "Category not found."}</p>
          <Link href="/admin/categories" className="mt-4 inline-block text-sm font-bold text-[#173f35] underline">Back to categories</Link>
        </div>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold">{category.name}</h1>
              <p className="mt-2 text-sm text-[#718071]">Category details</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/admin/categories" className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold">All categories</Link>
              <Link href={`/admin/categories/${category.id}/edit`} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white">Edit category</Link>
              <Link href={`/admin/categories/${category.id}/delete`} className="rounded-xl border border-[#ead5d2] bg-white px-4 py-2.5 text-sm font-bold text-[#9a4b43]">Delete</Link>
              <Link href={`/category/${category.slug}`} target="_blank" className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold">View in store</Link>
            </div>
          </div>
          <section className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Slug</dt><dd className="mt-1 font-semibold">{category.slug}</dd></div>
              <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Products</dt><dd className="mt-1 font-semibold">{category.products?.length ?? 0}</dd></div>
            </dl>
            {category.products?.length ? (
              <div className="mt-6 border-t border-[#edf0ea] pt-5">
                <h2 className="font-bold">Products in this category</h2>
                <ul className="mt-3 divide-y divide-[#edf0ea]">
                  {category.products.map((product) => (
                    <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <Link href={`/admin/products/${product.id}`} className="font-semibold text-[#173f35] underline underline-offset-2">{product.name}</Link>
                      <span className="text-[#718071]">{product.sku} · {product.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-6 border-t border-[#edf0ea] pt-5 text-sm text-[#718071]">There are no products in this category.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
