import Link from "next/link";
import { Heart } from "lucide-react";
import { RemoveSavedItemButton } from "@/components/account/account-forms";
import { getCustomerSavedItems, requireCustomer } from "@/lib/auth-dal";
import { mediaUrl } from "@/lib/api";

function price(value: string | null) {
  return value ? new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(Number(value)) : "Price on request";
}

export default async function CustomerSavedItemsPage() {
  await requireCustomer("/account/saved-items");
  const items = await getCustomerSavedItems();
  return <div className="space-y-6"><header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Customer account</p><h1 className="mt-2 text-3xl font-bold">Saved items</h1><p className="mt-2 text-sm text-[#718071]">Products you want to keep close.</p></header>{items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map((item) => { const image = item.product.images[0]; return <article key={item.id} className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white"><Link href={`/products/${encodeURIComponent(item.product.slug)}`} className="block"><div className="aspect-[4/3] bg-[#f2f5ee] bg-contain bg-center bg-no-repeat" role="img" aria-label={image?.altText || item.product.name} style={image ? { backgroundImage: `url("${mediaUrl(image.url)}")` } : undefined} /><div className="p-4"><h2 className="font-bold text-[#172117]">{item.product.name}</h2><p className="mt-1 text-sm text-[#536154]">{price(item.product.salePrice ?? item.product.regularPrice)}</p></div></Link><div className="px-4 pb-4"><RemoveSavedItemButton id={item.id} /></div></article>; })}</div> : <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-8 text-center"><Heart size={28} className="mx-auto text-[#718071]" /><h2 className="mt-3 text-lg font-bold">No saved items yet</h2><p className="mt-2 text-sm text-[#718071]">Save products from their product pages to find them here.</p><Link href="/shop" className="mt-5 inline-flex rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white">Explore products</Link></section>}</div>;
}
