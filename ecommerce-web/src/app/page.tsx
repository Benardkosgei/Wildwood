import Link from "next/link";
import { Check } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { CategoryCarousel, type StoreCategory } from "@/components/category-carousel";
import { HeroProductSlider, type HeroProductSlide } from "@/components/hero-product-slider";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { API_V1 } from "@/lib/api";

type Product = {
  id: string;
  name: string;
  slug: string;
  regularPrice: string | null;
  salePrice?: string | null;
  currency?: string;
  stockQuantity: number;
  category?: { name: string } | null;
  images?: { url: string; altText?: string | null }[];
};

type StoreSettings = {
  currency: string;
  whatsappNumber: string | null;
};

async function getApi<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${API_V1}${path}`, {
      cache: "no-store",
    });
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

function formatPrice(price: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(price));
}

export default async function Home() {
  const [products, categories, storeSettings] = await Promise.all([
    getApi<Product[]>("/products", []),
    getApi<StoreCategory[]>("/categories", []),
    getApi<StoreSettings>("/store-settings/public", {
      currency: "KES",
      whatsappNumber: null,
    }),
  ]);
  const heroSlides: HeroProductSlide[] = products.flatMap((product) => {
    const image = product.images?.[0];
    if (!image?.url) return [];
    return [{
      name: product.name,
      slug: product.slug,
      category: product.category?.name ?? "Outdoor collection",
      imageUrl: image.url,
      altText: image.altText,
    }];
  }).slice(0, 5);

  return (
    <main className="bg-[#f7f8f4] text-[#172117]">
      <section className="mx-auto max-w-[1280px] px-5 py-6 sm:py-8">
        <div className="grid overflow-hidden rounded-[28px] border border-[#e5e9e2] bg-white lg:grid-cols-[.95fr_1.05fr] lg:rounded-[32px]">
          <div className="flex flex-col justify-center px-6 py-9 sm:px-9 sm:py-11 lg:px-12 lg:py-14">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45] sm:text-sm">
              Outdoor living
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-bold leading-[1.08] tracking-tight text-[#172117] sm:text-5xl lg:text-6xl">
              Make room for the great outdoors.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#647064] sm:text-lg sm:leading-8">
              Explore safari tents, shade structures and outdoor furniture, selected for life outside.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#657d45] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#536a37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#657d45]"
              >
                Shop Now
              </Link>
              <Link
                href="/#categories"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-[#243366] px-5 py-3 text-sm font-bold text-[#243366] transition hover:bg-[#f3f4fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243366]"
              >
                Explore Categories
              </Link>
              <WhatsAppLink
                phoneNumber={storeSettings.whatsappNumber}
                productName="the Wildwood outdoor collection"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#657d45] px-5 py-3 text-sm font-bold text-[#536a37] transition hover:bg-[#f2f5ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#657d45]"
              />
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-sm text-[#647064] sm:gap-x-6">
              {["100% Genuine items", "M-Pesa & card payments", "Countrywide delivery"].map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <Check size={17} aria-hidden="true" className="shrink-0 text-[#78964b]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <HeroProductSlider slides={heroSlides} />
        </div>
      </section>

        <section id="categories" className="mx-auto max-w-[1180px] px-5 py-3 sm:py-4">
          <div className="mb-3 text-center">
            <p className="text-sm font-bold text-[#718071]">Explore</p>
            <h2 className="mt-1 text-3xl font-bold">Shop by category</h2>
          </div>
          {categories.length > 0 ? (
            <CategoryCarousel categories={categories} />
          ) : (
            <p className="rounded-2xl border border-dashed border-[#ccd4c8] p-6 text-sm text-[#718071]">
              Categories are not available right now.
            </p>
          )}
        </section>

        <section id="collection" className="mx-auto max-w-[1180px] px-5 py-12">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="text-sm font-bold text-[#718071]">Popular now</p>
              <h2 className="mt-1 text-3xl font-bold">Outdoor collection</h2>
            </div>
            <a href="/shop" className="text-sm font-bold underline underline-offset-4">
              View all
            </a>
          </div>

          {products.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  name={product.name}
                  slug={product.slug}
                  category={product.category?.name ?? "General"}
                  price={
                    product.salePrice
                      ? formatPrice(product.salePrice, product.currency ?? storeSettings.currency)
                      : product.regularPrice
                      ? formatPrice(product.regularPrice, product.currency ?? storeSettings.currency)
                        : null
                  }
                  image={product.images?.[0] ?? null}
                  whatsappNumber={storeSettings.whatsappNumber}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#ccd4c8] p-6 text-sm text-[#718071]">
              Products are not available right now.
            </p>
          )}
        </section>
    </main>
  );
}
