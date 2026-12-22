import { MediaTooLargeError, UnsupportedMediaTypeError } from "./media.errors";

/** App-wide max upload size for any image (product image, banner media, store logo). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageFormat = "jpeg" | "png" | "gif" | "ico" | "avif";

const MIME_BY_FORMAT: Record<ImageFormat, readonly string[]> = {
  jpeg: ["image/jpeg", "image/jpg"],
  png: ["image/png"],
  gif: ["image/gif"],
  ico: ["image/x-icon", "image/vnd.microsoft.icon"],
  avif: ["image/avif"],
};

function matchesSignature(data: Buffer, format: ImageFormat): boolean {
  switch (format) {
    case "jpeg":
      return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    case "png":
      return (
        data.length >= 8 &&
        data[0] === 0x89 &&
        data[1] === 0x50 &&
        data[2] === 0x4e &&
        data[3] === 0x47 &&
        data[4] === 0x0d &&
        data[5] === 0x0a &&
        data[6] === 0x1a &&
        data[7] === 0x0a
      );
    case "gif":
      return (
        data.length >= 6 &&
        data[0] === 0x47 &&
        data[1] === 0x49 &&
        data[2] === 0x46 &&
        data[3] === 0x38 &&
        (data[4] === 0x37 || data[4] === 0x39) &&
        data[5] === 0x61
      );
    case "ico":
      return data.length >= 4 && data[0] === 0x00 && data[1] === 0x00 && data[2] === 0x01 && data[3] === 0x00;
    case "avif":
      return data.length >= 12 && data.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(data.toString("ascii", 8, 12));
  }
}

function detectFormat(data: Buffer): ImageFormat | null {
  for (const format of Object.keys(MIME_BY_FORMAT) as ImageFormat[]) {
    if (matchesSignature(data, format)) return format;
  }
  return null;
}

/**
 * specs/security.md: every image upload (product images, banner media, store
 * logo) is restricted to a fixed allowlist — jpg/jpeg/png/avif/gif/ico, no
 * SVG (closes a stored-XSS vector) and nothing else — verified against the
 * file's actual bytes, not the client-supplied mimeType (trivially
 * spoofable), and capped at 5MB of decoded bytes. Throws before the file
 * ever reaches MediaStorage.
 */
export function validateImageUpload(media: { readonly mimeType: string; readonly data: Buffer }): void {
  if (media.data.byteLength > MAX_IMAGE_BYTES) {
    throw new MediaTooLargeError(`Image exceeds the ${MAX_IMAGE_BYTES / (1024 * 1024)}MB limit.`);
  }

  const format = detectFormat(media.data);
  if (!format || !MIME_BY_FORMAT[format].includes(media.mimeType.toLowerCase())) {
    throw new UnsupportedMediaTypeError("Only JPG, PNG, GIF, ICO and AVIF images are accepted.");
  }
}
