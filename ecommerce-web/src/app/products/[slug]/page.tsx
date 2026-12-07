import Link from "next/link";
import { notFound } from "next/navigation";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { ProductGallery } from "@/components/product-gallery";
import { ProductCard } from "@/components/product-card";
import { API_V1 } from "@/lib/api";

/* ── Types ────────────────────────────────────────────────────────────── */

type ProductImage = { id: string; url: string; altText: string | null };

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string | null;
  description: string | null;
  specifications: { name: string; value: string }[] | null;
  regularPrice: string | null;
  salePrice: string | null;
  currency: string;
  stockQuantity: number;
  category: { name: string; slug: string } | null;
  images: ProductImage[];
};

type ListProduct = {
  id: string;
  name: string;
  slug: string;
  regularPrice: string | null;
  salePrice: string | null;
  category: { name: string; slug: string } | null;
  images: { url: string; altText: string | null }[];
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

/* ── Helpers ──────────────────────────────────────────────────────────── */

function formatPrice(price: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(price));
}

/* ── Page ─────────────────────────────────────────────────────────────── */

export default async function ProductDetailsPage({ params }: PageProps) {
  const { slug } = await params;

  const [productRes, settingsRes] = await Promise.all([
    fetch(`${API_V1}/products/slug/${encodeURIComponent(slug)}`, { cache: "no-store" }),
    fetch(`${API_V1}/store-settings/public`, { cache: "no-store" }),
  ]);

  if (productRes.status === 404) notFound();
  if (!productRes.ok) throw new Error("Unable to load product details");
  const product = (await productRes.json()) as Product | null;
  if (!product) notFound();

  const settings = settingsRes.ok
    ? ((await settingsRes.json()) as { whatsappNumber: string | null })
    : { whatsappNumber: null };

  /* Fetch related products (same category, exclude self, max 4) */
  let related: ListProduct[] = [];
  if (product.category) {
    try {
      const relRes = await fetch(
        `${API_V1}/products?category=${encodeURIComponent(product.category.slug)}`,
        { cache: "no-store" },
      );
      if (relRes.ok) {
        const all = (await relRes.json()) as ListProduct[];
        related = all.filter((p) => p.id !== product.id).slice(0, 4);
      }
    } catch {
      /* non-critical — silently skip */
    }
  }

  const displayPrice = product.salePrice ?? product.regularPrice;
  const hasDiscount  = Boolean(product.salePrice && product.regularPrice);
  const inStock      = product.stockQuantity > 0;

  return (
    <main className="min-h-screen bg-[#f7f8f4] px-4 py-8 text-[#172117] sm:px-6">
      <div className="mx-auto max-w-[1200px]">

        {/* ── Breadcrumb ── */}
        <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs text-[#718071]" aria-label="Breadcrumb">
          <Link href="/" className="font-semibold transition-colors hover:text-[#173f35]">Home</Link>
          <span className="text-[#ccd4c8]">/</span>
          {product.category && (
            <>
              <Link href={`/shop?category=${product.category.slug}`} className="transition-colors hover:text-[#173f35]">
                {product.category.name}
              </Link>
              <span className="text-[#ccd4c8]">/</span>
            </>
          )}
          <span className="line-clamp-1 font-semibold text-[#173f35]">{product.name}</span>
        </nav>

        {/* ── Main card ── */}
        <div className="grid gap-0 overflow-hidden rounded-[28px] border border-[#dfe4dc] bg-white shadow-sm md:grid-cols-2">

          {/* Left — gallery */}
          <div className="p-4 sm:p-6 md:border-r md:border-[#f0f3ee]">
            <ProductGallery
              images={product.images}
              productName={product.name}
              productId={product.id}
            />
          </div>

          {/* Right — info + actions */}
          <div className="flex flex-col p-5 sm:p-8">

            {/* Category tag */}
            {product.category && (
              <Link
                href={`/shop?category=${product.category.slug}`}
                className="inline-flex w-fit rounded-full bg-[#edf1e9] px-3 py-1 text-xs font-bold uppercase tracking-[.12em] text-[#315a43] transition hover:bg-[#dde8d8]"
              >
                {product.category.name}
              </Link>
            )}

            {/* Name */}
            <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl md:text-4xl">
              {product.name}
            </h1>

            {/* SKU */}
            <p className="mt-1.5 text-xs text-[#9aaa9a]">
              SKU: <span className="font-mono">{product.sku}</span>
            </p>

            {/* Price block */}
            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              {displayPrice ? (
                <>
                  <span className="text-3xl font-extrabold text-[#173f35]">
                    {formatPrice(displayPrice, product.currency)}
                  </span>
                  {hasDiscount && product.regularPrice && (
                    <span className="text-base font-semibold text-[#9aaa9a] line-through">
                      {formatPrice(product.regularPrice, product.currency)}
                    </span>
                  )}
                  {hasDiscount && (
                    <span className="rounded-full bg-[#fef2f2] px-2.5 py-0.5 text-xs font-bold text-red-600">
                      SALE
                    </span>
                  )}
                </>
              ) : (
                <span className="text-xl font-bold text-[#173f35]">Price on request</span>
              )}
            </div>

            {/* Stock badge */}
            {displayPrice && (
              <div className="mt-3">
                <span className={[
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
                  inStock ? "bg-[#e6f4ea] text-[#1e7e34]" : "bg-red-50 text-red-700",
                ].join(" ")}>
                  <span className={[
                    "h-1.5 w-1.5 rounded-full",
                    inStock ? "bg-[#1e7e34]" : "bg-red-500",
                  ].join(" ")} />
                  {inStock ? "In stock" : "Out of stock"}
                </span>
              </div>
            )}

            {/* Short description */}
            {(product.shortDescription ?? product.description) && (
              <div className="mt-5 border-t border-[#f0f3ee] pt-5 text-sm leading-7 text-[#536154]">
                {product.shortDescription ?? product.description}
              </div>
            )}

            {/* Full description (only when both exist) */}
            {product.description && product.shortDescription && (
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-[#718071]">
                {product.description}
              </p>
            )}

            {/* ── Action buttons ── */}
            <div className="mt-auto pt-7">
              {displayPrice ? (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <AddToCartButton productId={product.id} className="flex-1" />
                  <WhatsAppLink
                    phoneNumber={settings.whatsappNumber}
                    productName={product.name}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1fb957]"
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href={`/request-quote?slug=${encodeURIComponent(product.slug)}`}
                    className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
                  >
                    Request a Quote
                  </Link>
                  <WhatsAppLink
                    phoneNumber={settings.whatsappNumber}
                    productName={product.name}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1fb957]"
                  />
                </div>
              )}

              {!displayPrice && (
                <p className="mt-3 text-xs leading-5 text-[#718071]">
                  Message us on WhatsApp or send a quote request to discuss pricing, sizing and availability.
                </p>
              )}
            </div>

            {/* Trust signals */}
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#f0f3ee] pt-5 text-center text-[10px] font-semibold uppercase tracking-wide text-[#9aaa9a]">
              {[
                { icon: "🚚", label: "Fast delivery" },
                { icon: "🛡️", label: "Quality assured" },
                { icon: "💬", label: "Expert support" },
              ].map(({ icon, label }) => (
                <div key={label} className="flex flex-col items-center gap-1">
                  <span className="text-base">{icon}</span>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Specifications ── */}
        {product.specifications?.length ? (
          <section className="mt-6 overflow-hidden rounded-[24px] border border-[#dfe4dc] bg-white shadow-sm">
            <div className="border-b border-[#f0f3ee] px-6 py-4">
              <h2 className="text-lg font-bold">Specifications</h2>
            </div>
            <dl className="divide-y divide-[#f0f3ee] px-6">
              {product.specifications.map((spec, idx) => (
                <div
                  key={`${spec.name}-${idx}`}
                  className="grid gap-1 py-3.5 text-sm sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6"
                >
                  <dt className="font-semibold text-[#536154]">{spec.name}</dt>
                  <dd className="whitespace-pre-line leading-6 text-[#172117]">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {/* ── Related products ── */}
        {related.length > 0 && (
          <section className="mt-10">
            {/* Header */}
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.14em] text-[#718071]">
                  You might also like
                </p>
                <h2 className="mt-1 text-2xl font-bold">
                  More from{" "}
                  <Link
                    href={`/shop?category=${product.category!.slug}`}
                    className="text-[#173f35] underline-offset-4 hover:underline"
                  >
                    {product.category!.name}
                  </Link>
                </h2>
              </div>
              <Link
                href={`/shop?category=${product.category!.slug}`}
                className="shrink-0 rounded-full border border-[#cfd7cb] px-4 py-2 text-sm font-bold text-[#173f35] transition hover:border-[#173f35] hover:bg-[#f4f8f3]"
              >
                View all →
              </Link>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard
                  key={p.id}
                  id={p.id}
                  name={p.name}
                  slug={p.slug}
                  price={p.salePrice ?? p.regularPrice}
                  category={p.category?.name ?? ""}
                  image={p.images[0] ?? null}
                  whatsappNumber={settings.whatsappNumber}
                />
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
