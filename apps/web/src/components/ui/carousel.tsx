"use client";

import { Children, useCallback, useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";

// docs/design-system.md "Carousel": the one slider used for the home hero,
// product rails and the product gallery. Slides stay server-rendered and are
// passed in as children; only this wrapper ships client JS.
export function Carousel({
  children,
  label,
  slideClassName = "basis-full",
  loop = false,
  autoplayMs,
  dragFree = false,
  showArrows = true,
  showDots = false,
  showCounter = false,
  className = "",
}: {
  children: ReactNode;
  label: string;
  slideClassName?: string;
  loop?: boolean;
  autoplayMs?: number;
  dragFree?: boolean;
  showArrows?: boolean;
  showDots?: boolean;
  showCounter?: boolean;
  className?: string;
}) {
  const slides = Children.toArray(children);
  const reducedMotion = usePrefersReducedMotion();
  const plugins =
    autoplayMs && !reducedMotion
      ? [Autoplay({ delay: autoplayMs, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true })]
      : [];
  const [viewportRef, embla] = useEmblaCarousel(
    { loop, dragFree, align: "start", containScroll: loop ? false : "trimSnaps", duration: reducedMotion ? 0 : 25 },
    plugins
  );
  const [selected, setSelected] = useState(0);
  const [snapCount, setSnapCount] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const sync = useCallback(() => {
    if (!embla) return;
    setSelected(embla.selectedScrollSnap());
    setSnapCount(embla.scrollSnapList().length);
    setCanPrev(embla.canScrollPrev());
    setCanNext(embla.canScrollNext());
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    sync();
    embla.on("select", sync).on("reInit", sync);
    return () => {
      embla.off("select", sync).off("reInit", sync);
    };
  }, [embla, sync]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      embla?.scrollPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      embla?.scrollNext();
    }
  };

  if (slides.length === 0) return null;
  const scrollable = snapCount > 1;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className={`relative ${className}`}
      onKeyDown={onKeyDown}
    >
      <div ref={viewportRef} className="overflow-hidden" tabIndex={scrollable ? 0 : -1}>
        <div className="flex touch-pan-y">
          {slides.map((slide, index) => (
            <div
              key={index}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              className={`min-w-0 shrink-0 grow-0 ${slideClassName}`}
            >
              {slide}
            </div>
          ))}
        </div>
      </div>

      {showArrows && scrollable ? (
        <>
          <ArrowButton direction="prev" disabled={!canPrev} onClick={() => embla?.scrollPrev()} />
          <ArrowButton direction="next" disabled={!canNext} onClick={() => embla?.scrollNext()} />
        </>
      ) : null}

      {showDots && scrollable ? (
        <div className="mt-3 flex justify-center gap-1">
          {Array.from({ length: snapCount }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to slide ${index + 1}`}
              aria-current={index === selected ? "true" : undefined}
              onClick={() => embla?.scrollTo(index)}
              className="flex h-6 w-6 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  index === selected ? "w-5 bg-foreground" : "w-1.5 bg-foreground/30"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}

      {showCounter && scrollable ? (
        <span className="absolute right-3 top-3 rounded-full bg-inverse/70 px-2.5 py-1 text-xs font-medium tabular-nums text-inverse-foreground">
          {selected + 1}/{snapCount}
        </span>
      ) : null}
    </section>
  );
}

function ArrowButton({
  direction,
  disabled,
  onClick,
}: {
  direction: "prev" | "next";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={direction === "prev" ? "Previous" : "Next"}
      disabled={disabled}
      onClick={onClick}
      className={`absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-muted active:scale-95 disabled:pointer-events-none disabled:opacity-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:hover)]:flex ${
        direction === "prev" ? "left-2" : "right-2"
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path
          d={direction === "prev" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}
