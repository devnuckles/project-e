import { ProductImage } from "./product-image";
import type { ProductImageDto } from "@/lib/catalog-api";

/**
 * Simple server-rendered gallery: a horizontally snap-scrolling strip on
 * mobile (native scroll, no JS), stacked on desktop. First pass per the
 * task brief — no lightbox/zoom.
 */
export function ProductGallery({ images, alt }: { images: readonly ProductImageDto[]; alt: string }) {
  const photos = [...images].filter((img) => !img.isVideo).sort((a, b) => a.position - b.position);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-[3/4] items-center justify-center rounded-md bg-petal text-sm text-midnight/40">
        Photos coming soon
      </div>
    );
  }

  return (
    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-md md:grid md:grid-cols-1 md:gap-3 md:overflow-visible">
      {photos.map((photo, index) => (
        <div
          key={photo.id}
          className="relative aspect-[3/4] w-full shrink-0 snap-start overflow-hidden rounded-md bg-petal"
        >
          <ProductImage
            url={photo.url}
            alt={photo.altTextEn ?? photo.altTextBn ?? `${alt} photo ${index + 1}`}
            sizes="(min-width: 768px) 50vw, 100vw"
            priority={index === 0}
          />
        </div>
      ))}
    </div>
  );
}
