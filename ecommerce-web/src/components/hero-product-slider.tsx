"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type HeroProductSlide = {
  name: string;
  slug: string;
  category: string;
  imageUrl: string;
  altText?: string | null;
};

export function HeroProductSlider({ slides }: { slides: HeroProductSlide[] }) {
  const touchStartX = useRef<number | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (
      slides.length < 2 ||
      paused ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  if (slides.length === 0) {
    return (
      <div className="grid min-h-[320px] place-items-center bg-[#e6ede2] p-8 text-center sm:min-h-[420px]">
        <div>
          <p className="text-sm font-bold uppercase tracking-[.14em] text-[#536154]">Wildwood outdoor collection</p>
          <p className="mt-3 text-2xl font-bold text-[#173f35]">Made for time outside.</p>
        </div>
      </div>
    );
  }

  const currentSlide = activeSlide % slides.length;

  function moveSlide(direction: -1 | 1) {
    setActiveSlide((current) => (current + direction + slides.length) % slides.length);
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    if (startX !== null && endX !== undefined && Math.abs(startX - endX) > 40) {
      moveSlide(startX > endX ? 1 : -1);
    }
    touchStartX.current = null;
  }

  return (
    <div
      id="homepage-product-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured outdoor products"
      className="relative min-h-[320px] overflow-hidden bg-[#e6ede2] sm:min-h-[420px] lg:min-h-[500px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setPaused(false);
        }
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(event) => {
        handleTouchEnd(event);
        setPaused(false);
      }}
    >
      <div
        className="flex h-full min-h-[320px] touch-pan-y transition-transform duration-700 ease-in-out motion-reduce:transition-none sm:min-h-[420px] lg:min-h-[500px]"
        style={{ transform: `translateX(-${currentSlide * 100}%)` }}
      >
        {slides.map((slide, slideIndex) => (
          <div
            key={`${slide.slug}-${slide.imageUrl}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${slide.name}, ${slideIndex + 1} of ${slides.length}`}
            aria-hidden={slideIndex !== currentSlide}
            inert={slideIndex !== currentSlide}
            className="relative min-h-[320px] w-full shrink-0 sm:min-h-[420px] lg:min-h-[500px]"
          >
            <Link
              href={`/products/${encodeURIComponent(slide.slug)}`}
              aria-label={`View ${slide.name}`}
              className="absolute inset-0"
            >
              <Image
                src={slide.imageUrl}
                alt={slide.altText ?? slide.name}
                fill
                priority={slideIndex === currentSlide}
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#172117]/75 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[.14em] text-white/80">{slide.category}</p>
                <h2 className="mt-2 max-w-lg text-2xl font-bold sm:text-3xl">{slide.name}</h2>
                <span className="mt-3 inline-flex text-sm font-bold underline underline-offset-4">Explore product</span>
              </div>
            </Link>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous featured product"
            aria-controls="homepage-product-carousel"
            onClick={() => moveSlide(-1)}
            className="absolute left-4 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#173f35] shadow transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173f35] sm:left-6 sm:h-12 sm:w-12"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next featured product"
            aria-controls="homepage-product-carousel"
            onClick={() => moveSlide(1)}
            className="absolute right-4 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#173f35] shadow transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173f35] sm:right-6 sm:h-12 sm:w-12"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
          <div className="absolute bottom-4 right-6 z-10 flex gap-2 sm:right-8">
            {slides.map((slide, index) => (
              <button
                key={`${slide.slug}-indicator`}
                type="button"
                aria-label={`Show featured product ${index + 1}: ${slide.name}`}
                aria-current={index === currentSlide ? "true" : undefined}
                onClick={() => setActiveSlide(index)}
                className={`h-1.5 rounded-full transition-all ${
                  index === currentSlide ? "w-8 bg-white" : "w-4 bg-white/55 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
