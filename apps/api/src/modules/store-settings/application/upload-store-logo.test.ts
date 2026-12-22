import { describe, expect, it } from "bun:test";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../../catalog/domain/ports/media-storage";
import { UnsupportedMediaTypeError } from "../../shared/domain/media.errors";
import { UploadStoreLogo } from "./upload-store-logo";
import { FakeAuditLogRepository, FakeStoreSettingsRepository } from "./testing/fakes";

const REAL_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

class FakeMediaStorage implements MediaStorage {
  async upload(media: UploadedMedia): Promise<StoredMedia> {
    return { url: `fake://stored/${media.filename}` };
  }
}

describe("UploadStoreLogo", () => {
  it("stores the stand-in's returned URL and audit logs the old/new URL only", async () => {
    const repository = new FakeStoreSettingsRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new UploadStoreLogo(repository, new FakeMediaStorage(), auditLog);

    const result = await useCase.execute({
      media: { filename: "logo.png", mimeType: "image/png", data: REAL_PNG },
      actorId: "staff-1",
    });

    expect(result.logoUrl).toBe("fake://stored/logo.png");
    expect(auditLog.entries).toEqual([
      {
        actorType: "staff",
        actorId: "staff-1",
        action: "store_settings.logo_updated",
        entityType: "store_settings",
        entityId: "singleton",
        before: { logoUrl: null },
        after: { logoUrl: "fake://stored/logo.png" },
      },
    ]);
  });

  it("rejects an upload whose bytes aren't a real allowed image", async () => {
    const repository = new FakeStoreSettingsRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new UploadStoreLogo(repository, new FakeMediaStorage(), auditLog);

    await expect(
      useCase.execute({
        media: { filename: "logo.png", mimeType: "image/png", data: Buffer.from("not-an-image") },
        actorId: "staff-1",
      })
    ).rejects.toThrow(UnsupportedMediaTypeError);
    expect(auditLog.entries).toHaveLength(0);
  });
});
