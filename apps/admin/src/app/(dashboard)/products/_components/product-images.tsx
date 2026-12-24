"use client";

// Upload/gallery UI for a product's images (specs/catalog.md #6). Mirrors the
// store-logo upload pattern (settings/store/page.tsx): read the file as a
// data URL client-side, strip the "data:...;base64," prefix, and POST the
// base64 payload — object storage isn't wired up yet (LoggingMediaStorage),
// so the server accepts the upload but the returned URL may not resolve to a
// real image yet; the gallery falls back to a placeholder tile when a thumbnail
// fails to load rather than showing a broken-image icon.
import { useState } from "react";
import {
  ApiError,
  addAdminProductImage,
  deleteAdminProductImage,
  reorderAdminProductImages,
  type AdminProductImage,
} from "@/lib/api-client";
import { copyForApiError } from "@/lib/api-errors";
import { Icon } from "../../_components/icons";
import { BUTTON_CLASSES, DangerButton, ErrorBanner, IconButton, Panel } from "../../_components/ui";

// Mirrors apps/api/src/modules/shared/domain/media-validation.ts — the
// server verifies the file's real magic bytes, this is just fast feedback
// before spending the upload round trip.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/avif",
];
const ACCEPT_ATTR = ".jpg,.jpeg,.png,.gif,.ico,.avif,image/jpeg,image/png,image/gif,image/x-icon,image/avif";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function validateClientSide(file: File): string | null {
  if (file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" is larger than 5MB — choose a smaller image.`;
  }
  // Some browsers leave `type` blank for less common formats (e.g. .ico) —
  // only reject when the browser reports a type and it's not allowed, the
  // server's magic-byte check is the real gate either way.
  if (file.type && !ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
    return `"${file.name}" isn't a supported image type — use JPG, PNG, GIF, ICO or AVIF.`;
  }
  return null;
}

function ImageThumb({ image }: { image: AdminProductImage }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-lg border border-dashed border-border bg-muted/60 p-2 text-center text-xs text-muted-foreground">
        Preview unavailable
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- unconfigured/arbitrary storage URLs, not a Next-optimizable domain
    <img
      src={image.url}
      alt={image.altTextEn || image.altTextBn || "Product image"}
      className="aspect-square w-full rounded-lg border border-border object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export function ProductImages({
  accessToken,
  productId,
  images,
  onChanged,
}: {
  accessToken: string;
  productId: string;
  images: AdminProductImage[];
  onChanged: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busyImageId, setBusyImageId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ordered = [...images].sort((a, b) => a.position - b.position);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const clientError = validateClientSide(file);
    if (clientError) {
      setUploadError(clientError);
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const dataBase64 = await fileToBase64(file);
      await addAdminProductImage(accessToken, productId, {
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        dataBase64,
      });
      onChanged();
    } catch (error) {
      setUploadError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setUploading(false);
    }
  }

  async function handleReorder(imageId: string, direction: "up" | "down") {
    const index = ordered.findIndex((img) => img.id === imageId);
    if (index === -1) return;
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (swapWith < 0 || swapWith >= ordered.length) return;

    const next = [...ordered];
    const temp = next[index] as AdminProductImage;
    next[index] = next[swapWith] as AdminProductImage;
    next[swapWith] = temp;

    setActionError(null);
    setBusyImageId(imageId);
    try {
      await reorderAdminProductImages(
        accessToken,
        productId,
        next.map((img) => img.id)
      );
      onChanged();
    } catch (error) {
      setActionError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setBusyImageId(null);
    }
  }

  async function handleDelete(imageId: string) {
    setActionError(null);
    setBusyImageId(imageId);
    try {
      await deleteAdminProductImage(accessToken, productId, imageId);
      onChanged();
    } catch (error) {
      setActionError(error instanceof ApiError ? copyForApiError(error, "catalog") : "Something went wrong, try again.");
    } finally {
      setBusyImageId(null);
    }
  }

  return (
    <Panel title="Images" description="The first image is the primary image on the storefront.">

      {uploadError ? (
        <div className="mb-4">
          <ErrorBanner message={uploadError} />
        </div>
      ) : null}
      {actionError ? (
        <div className="mb-4">
          <ErrorBanner message={actionError} />
        </div>
      ) : null}

      {ordered.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">No images yet. The first image you add becomes the primary image.</p>
      ) : (
        <ul className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {ordered.map((image, index) => {
            const busy = busyImageId === image.id;
            return (
              <li key={image.id} className="flex flex-col gap-2">
                <div className="relative">
                  <ImageThumb image={image} />
                  {index === 0 ? (
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-inverse px-2 py-0.5 text-[11px] font-semibold text-inverse-foreground">
                      Primary
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <IconButton
                    label="Move earlier"
                    className="h-9 w-9"
                    disabled={busy || index === 0}
                    onClick={() => handleReorder(image.id, "up")}
                  >
                    <Icon name="chevronDown" className="h-4 w-4 rotate-90" />
                  </IconButton>
                  <IconButton
                    label="Move later"
                    className="h-9 w-9"
                    disabled={busy || index === ordered.length - 1}
                    onClick={() => handleReorder(image.id, "down")}
                  >
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </IconButton>
                  <DangerButton
                    type="button"
                    className="ml-auto min-h-0 h-9 px-3 text-xs"
                    disabled={busy}
                    onClick={() => handleDelete(image.id)}
                  >
                    Delete
                  </DangerButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <label className={`${BUTTON_CLASSES.secondary} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring`}>
        {uploading ? "Uploading…" : "+ Add image"}
        <input type="file" accept={ACCEPT_ATTR} className="sr-only" disabled={uploading} onChange={handleFileChange} />
      </label>
      <p className="mt-1 text-xs text-muted-foreground">JPG, PNG, GIF, ICO or AVIF, up to 5MB.</p>
    </Panel>
  );
}
