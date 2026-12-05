import { notFound } from "next/navigation";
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
  params: Promise<{ slug: string }>;
};

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const [categoriesResponse, productsResponse, settingsResponse] = await Promise.all([
    fetch(`${API_V1}/categories`, { cache: "no-store" }),
    fetch(`${API_V1}/products?category=${encodeURIComponent(slug)}`, { cache: "no-store" }),
    fetch(`${API_V1}/store-settings/public`, { cache: "no-store" }),
  ]);
  const categories = await categoriesResponse.json() as { name: string; slug: string }[];
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const products = await productsResponse.json() as Product[];
  const settings = await settingsResponse.json() as { whatsappNumber: string | null; currency: string };
  function formatPrice(price: string, currency: string) {
    return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 })
      .format(Number(price));
  }

  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <p className="mt-10 text-sm font-bold uppercase tracking-[.14em] text-[#718071]">Outdoor category</p>
        <h1 className="mt-2 text-4xl font-bold">{category.name}</h1>
        {products.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                slug={product.slug}
                category={category.name}
                price={product.salePrice ? formatPrice(product.salePrice, product.currency || settings.currency) : product.regularPrice ? formatPrice(product.regularPrice, product.currency || settings.currency) : null}
                image={product.images?.[0] ?? null}
                whatsappNumber={settings.whatsappNumber}
              />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed border-[#ccd4c8] p-8 text-[#718071]">
            No products are available in this category yet.
          </p>
        )}
      </div>
    </main>
  );
}
