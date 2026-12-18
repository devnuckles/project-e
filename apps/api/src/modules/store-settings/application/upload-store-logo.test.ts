import { describe, expect, it } from "bun:test";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../../catalog/domain/ports/media-storage";
import { UploadStoreLogo } from "./upload-store-logo";
import { FakeAuditLogRepository, FakeStoreSettingsRepository } from "./testing/fakes";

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
      media: { filename: "logo.png", mimeType: "image/png", data: Buffer.from("fake-bytes") },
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
});
