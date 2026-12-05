import { ProductCard } from "@/components/product-card";
import { API_V1 } from "@/lib/api";

type Product = {
  id: string;
  name: string;
  slug: string;
  regularPrice: string | null;
  salePrice: string | null;
  currency: string;
  category?: { name: string } | null;
  images?: { url: string; altText?: string | null }[];
};

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

export default async function ShopPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const params = new URLSearchParams();
  if (q) params.set("q", q);

  const [productsResponse, settingsResponse] = await Promise.all([
    fetch(`${API_V1}/products${params.size ? `?${params}` : ""}`, {
      cache: "no-store",
    }),
    fetch(`${API_V1}/store-settings/public`, {
      cache: "no-store",
    }),
  ]);

  const products = (await productsResponse.json()) as Product[];
  const settings = await settingsResponse.json() as { whatsappNumber: string | null; currency: string };

  function formatPrice(price: string, currency: string) {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Number(price));
  }

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <form className="mt-8 flex gap-3" action="/shop">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search outdoor products"
            className="flex-1 rounded-full border border-[#cfd7cb] bg-white px-5 py-3 text-sm outline-none focus:border-[#173f35]"
          />
          <button className="rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white">
            Search
          </button>
        </form>
        <h1 className="mt-10 text-4xl font-bold">{q ? `Results for "${q}"` : "Outdoor collection"}</h1>
        {products.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                slug={product.slug}
                category={product.category?.name ?? "Outdoor collection"}
                price={product.salePrice ? formatPrice(product.salePrice, product.currency || settings.currency) : product.regularPrice ? formatPrice(product.regularPrice, product.currency || settings.currency) : null}
                image={product.images?.[0] ?? null}
                whatsappNumber={settings.whatsappNumber}
              />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed border-[#ccd4c8] p-8 text-[#718071]">
            No products matched your search.
          </p>
        )}
      </div>
    </main>
  );
}
