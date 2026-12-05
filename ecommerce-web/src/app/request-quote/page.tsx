import Link from "next/link";
import { notFound } from "next/navigation";
import { RequestQuoteForm } from "@/components/request-quote-form";
import { API_V1 } from "@/lib/api";

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
};

type PageProps = {
  searchParams: Promise<{ slug?: string }>;
};

export default async function RequestQuotePage({ searchParams }: PageProps) {
  const { slug } = await searchParams;
  if (!slug) notFound();

  const response = await fetch(
    `${API_V1}/products/slug/${encodeURIComponent(slug)}`,
    { cache: "no-store" },
  );
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Unable to load the selected product");

  const product = (await response.json()) as Product;

  return (
    <main className="min-h-[65vh] bg-[#f7f8f4] px-5 py-10 text-[#172117]">
      <div className="mx-auto max-w-[980px]">
        <nav className="text-sm text-[#718071]" aria-label="Breadcrumb">
          <Link href="/" className="font-semibold hover:text-[#173f35]">Home</Link>
          <span className="mx-2">/</span>
          <Link href={`/products/${encodeURIComponent(product.slug)}`} className="font-semibold hover:text-[#173f35]">
            {product.name}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-[#173f35]">Request a quote</span>
        </nav>

        <div className="mt-7 grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
          <aside className="h-fit rounded-2xl bg-[#e6ede2] p-6">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-[#718071]">Quote for</p>
            <h1 className="mt-3 text-2xl font-bold">{product.name}</h1>
            <p className="mt-2 text-sm text-[#536154]">Product code: {product.sku}</p>
            <p className="mt-5 text-sm leading-6 text-[#536154]">
              Tell us what you need and the store team will follow up by email with pricing and availability.
            </p>
            <Link
              href={`/products/${encodeURIComponent(product.slug)}`}
              className="mt-5 inline-flex text-sm font-bold text-[#173f35] underline underline-offset-4"
            >
              Back to product
            </Link>
          </aside>

          <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
            <h2 className="text-xl font-bold">Request a Quote</h2>
            <p className="mt-2 text-sm leading-6 text-[#718071]">
              Share your contact details and the quantity you&apos;re interested in.
            </p>
            <div className="mt-6">
              <RequestQuoteForm productId={product.id} productName={product.name} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
