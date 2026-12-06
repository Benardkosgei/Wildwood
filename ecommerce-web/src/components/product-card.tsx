"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { SaveProductButton } from "@/components/account/account-forms";
import { API_V1 } from "@/lib/api";

type ProductCardProps = {
  id: string;
  name: string;
  slug: string;
  price: string | null;
  category: string;
  image?: { url: string; altText?: string | null } | null;
  whatsappNumber: string | null;
};

export function ProductCard({ id, name, slug, price, category, image, whatsappNumber }: ProductCardProps) {
  const [status, setStatus] = useState<"idle" | "adding" | "added" | "error">("idle");
  const quoteOnly = price === null;
  const actionCount = 1 + Number(Boolean(whatsappNumber));
  const actionLayout = actionCount === 2 ? "grid-cols-2" : "grid-cols-1";
  const actionButtonClass =
    "flex min-h-11 min-w-0 items-center justify-center whitespace-nowrap rounded-full px-2 py-2.5 text-center text-xs font-bold leading-none transition xl:px-3 xl:text-sm";

  async function addToCart() {
    setStatus("adding");
    try {
      const guestKey = window.localStorage.getItem("wildwood_guest_cart") ?? crypto.randomUUID();
      window.localStorage.setItem("wildwood_guest_cart", guestKey);
      const response = await fetch(`${API_V1}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, quantity: 1, guestKey }),
      });
      if (response.ok) window.dispatchEvent(new Event("wildwood-cart-updated"));
      setStatus(response.ok ? "added" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[22px] border border-[#dfe4dc] bg-white">
      <Link href={`/products/${encodeURIComponent(slug)}`} className="relative block h-56 shrink-0 bg-[#edf1e9]">
        {image ? (
          <Image
            src={image.url}
            alt={image.altText ?? name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-3xl text-[#718071]">Wildwood</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">{category}</p>
        <h3 className="mt-2 text-sm font-bold">
          <Link href={`/products/${encodeURIComponent(slug)}`}>{name}</Link>
        </h3>
        <p className="mt-3 text-lg font-bold text-[#173f35]">
          {price ?? "Price on request"}
        </p>
        <div className={`mt-auto grid min-w-0 ${actionLayout} gap-2 pt-5`}>
          {quoteOnly ? (
            <Link
              href={`/request-quote?slug=${encodeURIComponent(slug)}`}
              className={`${actionButtonClass} bg-[#173f35] text-white hover:bg-[#245b4d]`}
            >
              Request a Quote
            </Link>
          ) : (
            <button
              type="button"
              disabled={status === "adding"}
              onClick={addToCart}
              className={`${actionButtonClass} border border-[#173f35] hover:bg-[#173f35] hover:text-white disabled:cursor-default disabled:opacity-70`}
            >
              {status === "adding" ? "Adding..." : status === "added" ? "Add another" : status === "error" ? "Try again" : "Add to cart"}
            </button>
          )}
          <WhatsAppLink
            phoneNumber={whatsappNumber}
            productName={name}
            className={`${actionButtonClass} gap-1 bg-[#25d366] text-white hover:bg-[#1fb957] sm:gap-1.5`}
          />
        </div>
        <div className="pt-2"><SaveProductButton productId={id} /></div>
      </div>
    </article>
  );
}
