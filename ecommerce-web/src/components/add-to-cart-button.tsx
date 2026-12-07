"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import Swal from "sweetalert2";
import { API_V1 } from "@/lib/api";

/** Must match the SweetAlert2 toast timer exactly. */
const TOAST_MS = 1800;

type Phase = "idle" | "loading" | "done";

type Props = {
  productId: string;
  variantId?: string;
  /** Extra Tailwind classes forwarded to the outer button wrapper. */
  className?: string;
};

const swalToast = {
  toast: true,
  position: "top-end" as const,
  timer: TOAST_MS,
  showConfirmButton: false,
  customClass: { popup: "rounded-2xl font-sans text-sm" },
};

export function AddToCartButton({ productId, variantId, className = "" }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Clean up any pending timer on unmount */
  useEffect(() => () => { if (resetTimer.current) clearTimeout(resetTimer.current); }, []);

  async function handleClick() {
    if (phase !== "idle") return;
    setPhase("loading");

    try {
      const guestKey =
        window.localStorage.getItem("wildwood_guest_cart") ?? crypto.randomUUID();
      window.localStorage.setItem("wildwood_guest_cart", guestKey);

      const response = await fetch(`${API_V1}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          ...(variantId ? { variantId } : {}),
          quantity: 1,
          guestKey,
        }),
      });

      if (response.ok) {
        window.dispatchEvent(new Event("wildwood-cart-updated"));
        setPhase("done");

        void Swal.fire({
          ...swalToast,
          icon: "success",
          text: "Cart successfully updated.",
        });

        /* Reset exactly when the toast dismisses */
        resetTimer.current = setTimeout(() => setPhase("idle"), TOAST_MS);
      } else {
        const body = (await response.json()) as { message?: string | string[] };
        const msg = Array.isArray(body.message)
          ? body.message.join(", ")
          : (body.message ?? "Could not add to cart.");
        setPhase("idle");
        void Swal.fire({
          icon: "error",
          title: "Could not add",
          text: msg,
          confirmButtonColor: "#173f35",
          customClass: {
            popup: "rounded-2xl font-sans",
            confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
          },
        });
      }
    } catch {
      setPhase("idle");
      void Swal.fire({
        icon: "error",
        title: "Could not add",
        text: "Something went wrong. Please try again.",
        confirmButtonColor: "#173f35",
        customClass: {
          popup: "rounded-2xl font-sans",
          confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
        },
      });
    }
  }

  const isLoading = phase === "loading";
  const isDone    = phase === "done";

  return (
    <button
      type="button"
      disabled={phase !== "idle"}
      onClick={() => void handleClick()}
      aria-label={isDone ? "Added to cart" : isLoading ? "Adding to cart" : "Add to cart"}
      aria-live="polite"
      className={[
        /* layout */
        "relative overflow-hidden",
        "flex min-h-12 min-w-0 items-center justify-center gap-2",
        "whitespace-normal break-words rounded-full px-5 py-3",
        "text-sm font-bold leading-tight text-white",
        /* colour transitions */
        "transition-colors duration-300",
        isDone    ? "bg-[#2e7d55]" : "bg-[#173f35] hover:bg-[#245b4d]",
        phase !== "idle" ? "cursor-default" : "",
        className,
      ].join(" ")}
    >
      {/* ── progress fill bar (slides in during loading) ── */}
      {isLoading && (
        <span
          aria-hidden="true"
          className="atc-fill absolute inset-0 origin-left bg-white/15 rounded-full"
        />
      )}

      {/* ── icon slot ── */}
      <span className="relative shrink-0">
        {isDone ? (
          <Check size={17} aria-hidden="true" className="atc-pop-in" strokeWidth={3} />
        ) : (
          <ShoppingBag
            size={17}
            aria-hidden="true"
            className={isLoading ? "animate-bounce" : ""}
          />
        )}
      </span>

      {/* ── label slot ── */}
      <span className="relative">
        {isDone ? (
          <span className="atc-label-down">Added to cart</span>
        ) : isLoading ? (
          <span className="atc-label-up">Adding...</span>
        ) : (
          "Add to cart"
        )}
      </span>
    </button>
  );
}
