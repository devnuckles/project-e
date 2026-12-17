import Image from "next/image";

interface ProductImageProps {
  url: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/**
 * Real product photos are the hero (SKILL.md anti-slop rule) — but today's
 * object storage is a stand-in (LoggingMediaStorage) that never persists
 * uploads and returns `about:blank#not-configured-...` placeholder URLs
 * (specs/catalog.md #6 names Backblaze B2/Cloudflare R2 as the real target,
 * not yet wired). Handing that straight to next/image would error. Treat
 * anything that isn't an http(s) URL as "no photo yet" and render an honest
 * placeholder instead of a broken image icon.
 */
export function ProductImage({ url, alt, sizes, priority, className }: ProductImageProps) {
  const isRealPhoto = /^https?:\/\//.test(url);

  if (!isRealPhoto) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-petal text-center text-xs text-midnight/40 ${className ?? ""}`}
        role="img"
        aria-label={alt || "Product photo coming soon"}
      >
        Photo coming soon
      </div>
    );
  }

  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={`object-cover ${className ?? ""}`}
    />
  );
}
