"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { API_V1, mediaUrl } from "@/lib/api";

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  regularPrice: string | null;
  currency: string;
  stockQuantity: number;
  status: string;
  shortDescription?: string | null;
  description?: string | null;
  specifications?: { name: string; value: string }[] | null;
  category?: { name: string } | null;
  images?: { url: string; altText?: string | null }[];
};

export default function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/products/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? "Product not found." : "Could not load product.");
        return response.json() as Promise<Product>;
      })
      .then((data) => {
        if (active) setProduct(data);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load product.");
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
      <p className="text-sm font-bold text-[#718071]">Catalogue / Products</p>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading product…</p>
      ) : error || !product ? (
        <div className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <p role="alert" className="text-sm text-red-700">{error || "Product not found."}</p>
          <Link href="/admin/products" className="mt-4 inline-block text-sm font-bold text-[#173f35] underline">Back to products</Link>
        </div>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold">{product.name}</h1>
              <p className="mt-2 text-sm text-[#718071]">Product details</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/admin/products" className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold">All products</Link>
              <Link href={`/admin/products/${product.id}/edit`} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white">Edit product</Link>
              <Link href={`/admin/products/${product.id}/archive`} className="rounded-xl border border-[#ead5d2] bg-white px-4 py-2.5 text-sm font-bold text-[#9a4b43]">Archive</Link>
            </div>
          </div>
          <section className="mt-6 grid gap-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 md:grid-cols-[minmax(0,1fr)_1.2fr]">
            <div className="space-y-3">
              {product.images?.[0] ? (
                <div className="relative min-h-64 overflow-hidden rounded-xl bg-[#edf1e9]">
                  <Image
                    src={mediaUrl(product.images[0].url)}
                    alt={product.images[0].altText ?? product.name}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 480px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="grid min-h-64 place-items-center rounded-xl bg-[#edf1e9] text-sm text-[#718071]">No product image</div>
              )}
              {product.images && product.images.length > 1 && (
                <div className="grid grid-cols-4 gap-2" aria-label="Product gallery">
                  {product.images.slice(1).map((image) => (
                    <div key={image.url} className="relative aspect-square overflow-hidden rounded-lg bg-[#edf1e9]">
                      <Image
                        src={mediaUrl(image.url)}
                        alt={image.altText ?? product.name}
                        fill
                        unoptimized
                        sizes="120px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <dl className="grid gap-5 sm:grid-cols-2">
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">SKU</dt><dd className="mt-1 font-semibold">{product.sku}</dd></div>
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Slug</dt><dd className="mt-1 font-semibold">{product.slug}</dd></div>
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Category</dt><dd className="mt-1 font-semibold">{product.category?.name ?? "Uncategorised"}</dd></div>
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Price</dt><dd className="mt-1 font-semibold">{product.regularPrice ? new Intl.NumberFormat("en-KE", { style: "currency", currency: product.currency }).format(Number(product.regularPrice)) : "Price on request"}</dd></div>
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Stock</dt><dd className="mt-1 font-semibold">{product.stockQuantity} units</dd></div>
                <div><dt className="text-xs font-bold uppercase tracking-wide text-[#718071]">Status</dt><dd className="mt-1 font-semibold">{product.status}</dd></div>
              </dl>
              {(product.shortDescription || product.description) && (
                <div className="mt-6 border-t border-[#edf0ea] pt-5">
                  <h2 className="font-bold">Description</h2>
                  {product.shortDescription && <p className="mt-2 text-sm leading-6 text-[#536154]">{product.shortDescription}</p>}
                  {product.description && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#536154]">{product.description}</p>}
                </div>
              )}
              {product.specifications && product.specifications.length > 0 && (
                <div className="mt-6 border-t border-[#edf0ea] pt-5">
                  <h2 className="font-bold">Specifications</h2>
                  <dl className="mt-3 divide-y divide-[#edf0ea]">
                    {product.specifications.map((specification, index) => (
                      <div key={`${specification.name}-${index}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3 py-2 text-sm">
                        <dt className="font-semibold text-[#718071]">{specification.name}</dt>
                        <dd className="whitespace-pre-line text-[#536154]">{specification.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
