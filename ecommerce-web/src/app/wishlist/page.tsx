import Link from "next/link";

export default function WishlistPage() {
  return (
    <main className="bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto max-w-[1180px]">
        <div className="mt-10 rounded-3xl border border-[#dfe4dc] bg-white p-8">
          <h1 className="text-3xl font-bold">Wishlist</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#718071]">
            Wishlist support is planned. You can still browse the outdoor collection or ask the store about any product.
          </p>
          <Link href="/shop" className="mt-6 inline-block rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white">
            Browse products
          </Link>
        </div>
      </div>
    </main>
  );
}
