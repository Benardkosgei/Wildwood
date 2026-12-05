"use client";

import { useRef, useState, useSyncExternalStore, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type StoreCategory = {
  id: string;
  name: string;
  slug: string;
};

const carouselId = "wildwood-category-carousel";

function subscribeToViewport(onChange: () => void) {
  const tablet = window.matchMedia("(min-width: 640px)");
  const desktop = window.matchMedia("(min-width: 1024px)");
  tablet.addEventListener("change", onChange);
  desktop.addEventListener("change", onChange);
  return () => {
    tablet.removeEventListener("change", onChange);
    desktop.removeEventListener("change", onChange);
  };
}

function getItemsPerSlide() {
  if (window.matchMedia("(min-width: 1024px)").matches) return 4;
  if (window.matchMedia("(min-width: 640px)").matches) return 2;
  return 1;
}

export function CategoryCarousel({ categories }: { categories: StoreCategory[] }) {
  const touchStartX = useRef<number | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const itemsPerSlide = useSyncExternalStore(subscribeToViewport, getItemsPerSlide, () => 1);
  const slides = Array.from(
    { length: Math.ceil(categories.length / itemsPerSlide) },
    (_, index) => categories.slice(index * itemsPerSlide, (index + 1) * itemsPerSlide),
  );

  if (categories.length === 0) return null;

  const currentSlide = Math.min(activeSlide, slides.length - 1);
  function moveSlide(direction: -1 | 1) {
    setActiveSlide((current) => (Math.min(current, slides.length - 1) + direction + slides.length) % slides.length);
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
    <div className="mx-auto flex w-full max-w-[1080px] items-center justify-center gap-2 sm:gap-4">
      {slides.length > 1 && (
        <button
          type="button"
          aria-controls={carouselId}
          aria-label="Previous categories"
          onClick={() => moveSlide(-1)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#dfe4dc] bg-white text-[#173f35] transition hover:border-[#173f35] hover:bg-[#edf1e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173f35]"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      )}

      <div
        id={carouselId}
        className="min-w-0 flex-1 overflow-hidden"
        role="region"
        aria-roledescription="carousel"
        aria-label="Store categories"
      >
        <div
          className="flex touch-pan-y transition-transform duration-500 ease-in-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={handleTouchEnd}
        >
          {slides.map((slide, slideIndex) => (
            <div
              key={slide[0]?.id ?? slideIndex}
              role="group"
              aria-roledescription="slide"
              aria-label={`Slide ${slideIndex + 1} of ${slides.length}`}
              aria-hidden={slideIndex !== currentSlide}
              inert={slideIndex !== currentSlide}
              className="w-full shrink-0"
            >
              <div className="flex justify-center gap-3">
                {slide.map((category) => (
                  <a
                    key={category.id}
                    href={`/category/${category.slug}`}
                    title={category.name}
                    className="flex min-h-16 min-w-0 items-center justify-center rounded-2xl border border-[#dfe4dc] bg-white px-3 py-3 text-center font-bold text-[#172117] no-underline transition hover:-translate-y-0.5 hover:border-[#173f35] hover:text-[#173f35] sm:px-5"
                    style={{
                      flex: `0 0 calc((100% - ${(itemsPerSlide - 1) * 0.75}rem) / ${itemsPerSlide})`,
                    }}
                  >
                    <span className="w-full truncate">{category.name}</span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          Slide {currentSlide + 1} of {slides.length}
        </p>
      </div>

      {slides.length > 1 && (
        <button
          type="button"
          aria-controls={carouselId}
          aria-label="Next categories"
          onClick={() => moveSlide(1)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#dfe4dc] bg-white text-[#173f35] transition hover:border-[#173f35] hover:bg-[#edf1e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173f35]"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
