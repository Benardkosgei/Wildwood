"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ShoppingBag } from "lucide-react";
import Swal from "sweetalert2";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { SaveProductButton } from "@/components/account/account-forms";
import { API_V1 } from "@/lib/api";

const TOAST_MS = 1800;
type Phase = "idle" | "loading" | "done";

type ProductCardProps = {
  id: string;
  name: string;
  slug: string;
  price: string | null;
  category: string;
  image?: { url: string; altText?: string | null } | null;
  whatsappNumber: string | null;
};

/**
 * Shared card-button token — every action button on the card uses this.
 * Fixed height (h-9), fixed font size (text-xs), no responsive overrides
 * so all buttons are always identical regardless of viewport.
 */
const BTN =
  "relative overflow-hidden flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors";

export function ProductCard({ id, name, slug, price, category, image, whatsappNumber }: ProductCardProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (resetTimer.current) clearTimeout(resetTimer.current); }, []);

  const quoteOnly = price === null;

  async function addToCart() {
    if (phase !== "idle") return;
    setPhase("loading");
    try {
      const guestKey = window.localStorage.getItem("wildwood_guest_cart") ?? crypto.randomUUID();
      window.localStorage.setItem("wildwood_guest_cart", guestKey);
      const response = await fetch(`${API_V1}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, quantity: 1, guestKey }),
      });

      if (response.ok) {
        window.dispatchEvent(new Event("wildwood-cart-updated"));
        setPhase("done");
        void Swal.fire({
          icon: "success",
          text: "Cart successfully updated.",
          timer: TOAST_MS,
          showConfirmButton: false,
          toast: true,
          position: "top-end",
          customClass: { popup: "rounded-2xl font-sans text-sm" },
        });
        resetTimer.current = setTimeout(() => setPhase("idle"), TOAST_MS);
      } else {
        const body = (await response.json()) as { message?: string | string[] };
        const msg = Array.isArray(body.message) ? body.message.join(", ") : (body.message ?? "Could not add to cart.");
        setPhase("idle");
        void Swal.fire({
          icon: "error", title: "Could not add", text: msg,
          confirmButtonColor: "#173f35",
          customClass: { popup: "rounded-2xl font-sans", confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold" },
        });
      }
    } catch {
      setPhase("idle");
      void Swal.fire({
        icon: "error", title: "Could not add", text: "Something went wrong. Please try again.",
        confirmButtonColor: "#173f35",
        customClass: { popup: "rounded-2xl font-sans", confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold" },
      });
    }
  }

  const isLoading = phase === "loading";
  const isDone    = phase === "done";

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-[#dfe4dc] bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(23,63,53,0.13)]">

      {/* ── Image ── */}
      <div className="relative block h-48 shrink-0 overflow-hidden bg-[#edf1e9]">
        <Link href={`/products/${encodeURIComponent(slug)}`} className="absolute inset-0">
          {image ? (
            <Image
              src={image.url}
              alt={image.altText ?? name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-2xl text-[#718071]">
              Wildwood
            </span>
          )}
        </Link>

        {/* Save button — fades in on hover */}
        <div className="absolute right-2.5 top-2.5 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
          <SaveProductButton productId={id} icon />
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#718071]">{category}</p>
        <h3 className="mt-1 text-sm font-bold leading-snug">
          <Link href={`/products/${encodeURIComponent(slug)}`} className="hover:text-[#173f35]">
            {name}
          </Link>
        </h3>
        <p className="mt-2 text-sm font-bold text-[#173f35]">
          {price ?? "Price on request"}
        </p>

        {/* ── Buttons — all same height, font, padding ── */}
        <div className="mt-auto flex gap-1.5 pt-3">
          {quoteOnly ? (
            <Link
              href={`/request-quote?slug=${encodeURIComponent(slug)}`}
              className={`${BTN} bg-[#173f35] text-white hover:bg-[#245b4d]`}
            >
              Request a Quote
            </Link>
          ) : (
            <button
              type="button"
              disabled={phase !== "idle"}
              onClick={() => void addToCart()}
              aria-label={isDone ? "Added to cart" : isLoading ? "Adding to cart" : "Add to cart"}
              aria-live="polite"
              className={`${BTN} disabled:cursor-default ${
                isDone
                  ? "bg-[#2e7d55] text-white"
                  : "bg-[#173f35] text-white hover:bg-[#245b4d]"
              }`}
            >
              {isLoading && (
                <span aria-hidden="true" className="atc-fill absolute inset-0 origin-left rounded-full bg-white/15" />
              )}
              <span className="relative shrink-0">
                {isDone ? (
                  <Check size={12} aria-hidden="true" className="atc-pop-in" strokeWidth={3} />
                ) : (
                  <ShoppingBag size={12} aria-hidden="true" className={isLoading ? "animate-bounce" : ""} />
                )}
              </span>
              <span className="relative">
                {isDone ? <span className="atc-label-down">Added</span>
                  : isLoading ? <span className="atc-label-up">Adding...</span>
                  : "Add to cart"}
              </span>
            </button>
          )}

          <WhatsAppLink
            phoneNumber={whatsappNumber}
            productName={name}
            className={`${BTN} bg-[#25d366] text-white hover:bg-[#1fb957]`}
          />
        </div>
      </div>
    </article>
  );
}
