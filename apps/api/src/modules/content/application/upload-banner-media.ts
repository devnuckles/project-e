import { Inject, Injectable } from "@nestjs/common";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../../catalog/domain/ports/media-storage";
import { validateImageUpload } from "../../shared/domain/media-validation";
import { CONTENT_TOKENS } from "../content.tokens";

/**
 * specs/merchandising.md #8: banners have no product to attach an image to,
 * so this is its own small use case — but it uploads through the exact same
 * `MediaStorage` port/adapter Catalog's product images use (same
 * `LoggingMediaStorage` stand-in bound in content.module.ts), not a second
 * upload mechanism.
 */
@Injectable()
export class UploadBannerMedia {
  constructor(@Inject(CONTENT_TOKENS.MediaStorage) private readonly mediaStorage: MediaStorage) {}

  async execute(media: UploadedMedia): Promise<StoredMedia> {
    validateImageUpload(media);
    return this.mediaStorage.upload(media);
  }
}
