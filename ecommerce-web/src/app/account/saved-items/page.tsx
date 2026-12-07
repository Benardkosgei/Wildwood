import Link from "next/link";
import { Heart } from "lucide-react";
import { getCustomerSavedItems, requireCustomer } from "@/lib/auth-dal";
import { ProductCard } from "@/components/product-card";
import { RemoveSavedItemButton } from "@/components/account/account-forms";
import { API_V1 } from "@/lib/api";

export default async function CustomerSavedItemsPage() {
  await requireCustomer("/account/saved-items");

  const [items, settingsRes] = await Promise.all([
    getCustomerSavedItems(),
    fetch(`${API_V1}/store-settings/public`, { cache: "no-store" }),
  ]);

  const settings = settingsRes.ok
    ? ((await settingsRes.json()) as { whatsappNumber: string | null })
    : { whatsappNumber: null };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">
          Customer account
        </p>
        <h1 className="mt-2 text-3xl font-bold">Saved items</h1>
        <p className="mt-2 text-sm text-[#718071]">
          Products you want to keep close.
        </p>
      </header>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col">
              <ProductCard
                id={item.product.id}
                name={item.product.name}
                slug={item.product.slug}
                price={item.product.salePrice ?? item.product.regularPrice}
                category={item.product.category?.name ?? ""}
                image={item.product.images[0] ?? null}
                whatsappNumber={settings.whatsappNumber}
              />
              <div className="px-1">
                <RemoveSavedItemButton id={item.id} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-10 text-center">
          <Heart size={32} className="mx-auto text-[#718071]" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold">No saved items yet</h2>
          <p className="mt-2 text-sm text-[#718071]">
            Save products from their pages to find them here.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
          >
            Explore products
          </Link>
        </section>
      )}
    </div>
  );
}
