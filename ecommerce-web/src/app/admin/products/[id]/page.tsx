"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [thumbnailStart, setThumbnailStart] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/products/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? "Product not found." : "Could not load product.");
        return response.json() as Promise<Product>;
      })
      .then((data) => {
        if (active) {
          setProduct(data);
          setActiveImageIndex(0);
          setThumbnailStart(0);
        }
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

  const images = product?.images ?? [];
  const activeImage = images[activeImageIndex] ?? images[0];
  const canSlide = images.length > 4;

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
              {activeImage ? (
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#edf1e9]">
                  <Image
                    src={mediaUrl(activeImage.url)}
                    alt={activeImage.altText ?? product.name}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 480px"
                    className="object-contain"
                  />
                </div>
              ) : (
                <div className="grid min-h-64 place-items-center rounded-xl bg-[#edf1e9] text-sm text-[#718071]">No product image</div>
              )}
              {images.length > 0 && (
                <div className="flex items-center gap-2" aria-label="Product gallery">
                  {canSlide && (
                    <button
                      type="button"
                      onClick={() => setThumbnailStart((current) => Math.max(0, current - 1))}
                      disabled={thumbnailStart === 0}
                      aria-label="Show previous product images"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#dfe4dc] text-[#536154] transition hover:border-[#173f35] hover:text-[#173f35] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                  )}
                  <div className="grid min-w-0 flex-1 grid-cols-4 gap-2">
                    {images.slice(thumbnailStart, thumbnailStart + 4).map((image, visibleIndex) => {
                      const imageIndex = thumbnailStart + visibleIndex;
                      const selected = imageIndex === activeImageIndex;
                      return (
                        <button
                          key={image.url}
                          type="button"
                          onClick={() => setActiveImageIndex(imageIndex)}
                          aria-label={`Show product image ${imageIndex + 1}`}
                          aria-pressed={selected}
                          className={`relative aspect-square overflow-hidden rounded-lg border-2 bg-[#edf1e9] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173f35] ${selected ? "border-[#173f35] ring-2 ring-[#173f35]/15" : "border-transparent hover:border-[#9aaa94]"}`}
                        >
                          <Image
                            src={mediaUrl(image.url)}
                            alt={image.altText ?? `${product.name} image ${imageIndex + 1}`}
                            fill
                            unoptimized
                            sizes="120px"
                            className="object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                  {canSlide && (
                    <button
                      type="button"
                      onClick={() => setThumbnailStart((current) => Math.min(images.length - 4, current + 1))}
                      disabled={thumbnailStart >= images.length - 4}
                      aria-label="Show more product images"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#dfe4dc] text-[#536154] transition hover:border-[#173f35] hover:text-[#173f35] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  )}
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
