"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import { SaveProductButton } from "@/components/account/account-forms";

type GalleryImage = { id: string; url: string; altText: string | null };

type Props = {
  images: GalleryImage[];
  productName: string;
  productId: string;
};

export function ProductGallery({ images, productName, productId }: Props) {
  const [active, setActive] = useState(0);

  /* ── no images fallback ── */
  if (images.length === 0) {
    return (
      <div className="relative flex aspect-square items-center justify-center rounded-3xl bg-[#edf1e9] text-sm text-[#718071]">
        Product image coming soon
        <div className="absolute right-3 top-3">
          <SaveProductButton productId={productId} icon />
        </div>
      </div>
    );
  }

  const prev = () => setActive((i) => (i - 1 + images.length) % images.length);
  const next = () => setActive((i) => (i + 1) % images.length);

  return (
    <div className="flex flex-col gap-3">
      {/* ── Main image ── */}
      <div className="group relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#edf1e9] md:aspect-square">
        {images.map((img, idx) => (
          <div
            key={img.id}
            aria-hidden={idx !== active}
            className={[
              "absolute inset-0 transition-opacity duration-500",
              idx === active ? "opacity-100 z-10" : "opacity-0 z-0",
            ].join(" ")}
          >
            <Image
              src={mediaUrl(img.url)}
              alt={img.altText ?? productName}
              fill
              unoptimized
              priority={idx === 0}
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        ))}

        {/* Save button — top right, appears on hover */}
        <div className="absolute right-3 top-3 z-20 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
          <SaveProductButton productId={productId} icon />
        </div>

        {/* Prev / Next arrows — only when multiple images */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full bg-white/80 shadow backdrop-blur-sm transition hover:bg-white opacity-0 group-hover:opacity-100"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full bg-white/80 shadow backdrop-blur-sm transition hover:bg-white opacity-0 group-hover:opacity-100"
            >
              <ChevronRight size={18} />
            </button>

            {/* Dot indicators */}
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActive(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={[
                    "h-1.5 rounded-full transition-all duration-300",
                    idx === active
                      ? "w-5 bg-white"
                      : "w-1.5 bg-white/60 hover:bg-white/90",
                  ].join(" ")}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Thumbnail strip ── */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(idx)}
              aria-label={`View image ${idx + 1}`}
              className={[
                "relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition-all duration-200",
                idx === active
                  ? "ring-2 ring-[#173f35] ring-offset-2"
                  : "opacity-60 hover:opacity-100",
              ].join(" ")}
            >
              <Image
                src={mediaUrl(img.url)}
                alt={img.altText ?? `${productName} thumbnail ${idx + 1}`}
                fill
                unoptimized
                sizes="64px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
