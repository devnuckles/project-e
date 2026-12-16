import { createHash, randomUUID } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../domain/ports/media-storage";

/**
 * Stand-in until Backblaze B2/Cloudflare R2 is wired (see the port's
 * docblock). Deliberately never persists the uploaded bytes anywhere — a
 * fake "success" that silently drops the file is more dangerous than an
 * obviously-placeholder URL, so the URL is derived from a content hash,
 * not from real storage, same spirit as LoggingSmsGateway not faking a send.
 */
@Injectable()
export class LoggingMediaStorage implements MediaStorage {
  private readonly logger = new Logger(LoggingMediaStorage.name);

  async upload(media: UploadedMedia): Promise<StoredMedia> {
    this.logger.warn(`Object storage not configured — "${media.filename}" was not actually stored.`);
    const hash = createHash("sha256").update(media.data).digest("hex").slice(0, 16);
    return { url: `about:blank#not-configured-${hash}-${randomUUID()}` };
  }
}
