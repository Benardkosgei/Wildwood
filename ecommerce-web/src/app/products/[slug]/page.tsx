import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { SaveProductButton } from "@/components/account/account-forms";
import { API_V1, mediaUrl } from "@/lib/api";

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
  images: { id: string; url: string; altText: string | null }[];
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

function formatPrice(price: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(price));
}

export default async function ProductDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  const response = await fetch(
    `${API_V1}/products/slug/${encodeURIComponent(slug)}`,
    { cache: "no-store" },
  );
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Unable to load product details");
  const product = (await response.json()) as Product | null;
  if (!product) notFound();

  const settingsResponse = await fetch(`${API_V1}/store-settings/public`, {
    cache: "no-store",
  });
  if (!settingsResponse.ok) throw new Error("Unable to load store contact settings");
  const settings = (await settingsResponse.json()) as { whatsappNumber: string | null };
  const displayPrice = product.salePrice ?? product.regularPrice;
  const actionLayout = settings.whatsappNumber ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1";

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <nav className="mb-6 text-sm text-[#718071]" aria-label="Breadcrumb">
          <Link href="/" className="font-semibold hover:text-[#173f35]">Home</Link>
          <span className="mx-2">/</span>
          {product.category && (
            <>
              <Link href={`/?category=${product.category.slug}`} className="hover:text-[#173f35]">
                {product.category.name}
              </Link>
              <span className="mx-2">/</span>
            </>
          )}
          <span className="font-semibold text-[#173f35]">{product.name}</span>
        </nav>

        <div className="grid gap-8 rounded-[28px] border border-[#dfe4dc] bg-white p-5 md:grid-cols-2 md:p-8">
          <div className="space-y-4">
            {product.images.length > 0 ? (
              <>
                <div className="relative min-h-[320px] overflow-hidden rounded-2xl bg-[#edf1e9] md:min-h-[520px]">
                  <Image
                    src={mediaUrl(product.images[0].url)}
                    alt={product.images[0].altText ?? product.name}
                    fill
                    unoptimized
                    priority
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                {product.images.length > 1 && (
                  <div className="grid grid-cols-4 gap-3">
                    {product.images.slice(1).map((image) => (
                      <div key={image.id} className="relative h-24 overflow-hidden rounded-xl bg-[#edf1e9]">
                        <Image
                          src={mediaUrl(image.url)}
                          alt={image.altText ?? product.name}
                          fill
                          unoptimized
                          sizes="150px"
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-[320px] items-center justify-center rounded-2xl bg-[#edf1e9] text-[#718071]">
                Product image coming soon
              </div>
            )}
          </div>

          <section className="flex flex-col py-2 md:py-6">
            <p className="text-sm font-bold uppercase tracking-[.14em] text-[#718071]">
              {product.category?.name ?? "Outdoor collection"}
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-tight md:text-5xl">{product.name}</h1>
            <p className="mt-3 text-sm text-[#718071]">Product code: {product.sku}</p>
            <p className="mt-6 text-2xl font-bold text-[#173f35]">
              {displayPrice
                ? formatPrice(displayPrice, product.currency)
                : "Price on request"}
            </p>
            <div className="mt-6 border-y border-[#e5e9e2] py-5 text-sm leading-7 text-[#536154]">
              {product.shortDescription ?? product.description ?? (
                <p>Ask us for product specifications, options, pricing and availability.</p>
              )}
            </div>
            {product.description && product.shortDescription && (
              <p className="mt-5 whitespace-pre-line text-sm leading-7 text-[#536154]">
                {product.description}
              </p>
            )}
            <div className={`mt-7 grid min-w-0 ${displayPrice ? "grid-cols-1" : actionLayout} gap-2`}>
              {!displayPrice && (
                <Link
                  href={`/request-quote?slug=${encodeURIComponent(product.slug)}`}
                  className="flex min-h-12 min-w-0 items-center justify-center whitespace-normal break-words rounded-full bg-[#173f35] px-2 py-3 text-center text-xs font-bold leading-tight text-white transition hover:bg-[#245b4d] sm:text-sm"
                >
                  Request a Quote
                </Link>
              )}
              <WhatsAppLink
                phoneNumber={settings.whatsappNumber}
                productName={product.name}
                className="flex min-h-12 min-w-0 items-center justify-center gap-1 whitespace-normal break-words rounded-full bg-[#25d366] px-2 py-3 text-center text-xs font-bold leading-tight text-white transition hover:bg-[#1fb957] sm:gap-2 sm:text-sm"
              />
            </div>
            {!displayPrice && (
              <p className="mt-4 text-xs leading-5 text-[#718071]">
                Send a quote request or message us on WhatsApp to discuss pricing, sizing, installation and availability.
              </p>
            )}
            <div className="mt-4"><SaveProductButton productId={product.id} /></div>
          </section>
        </div>
        {product.specifications?.length ? (
          <section className="mt-8 rounded-[28px] border border-[#dfe4dc] bg-white p-5 md:p-8">
            <h2 className="text-2xl font-bold">Specifications</h2>
            <dl className="mt-4 divide-y divide-[#edf0ea]">
              {product.specifications.map((specification, index) => (
                <div key={`${specification.name}-${index}`} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-6">
                  <dt className="font-semibold text-[#718071]">{specification.name}</dt>
                  <dd className="whitespace-pre-line leading-6 text-[#536154]">{specification.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </div>
    </main>
  );
}
