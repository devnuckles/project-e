import { describe, expect, it } from "bun:test";
import type { MediaStorage, StoredMedia, UploadedMedia } from "../../catalog/domain/ports/media-storage";
import { UnsupportedMediaTypeError } from "../../shared/domain/media.errors";
import { UploadBannerMedia } from "./upload-banner-media";

const REAL_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

class FakeMediaStorage implements MediaStorage {
  async upload(media: UploadedMedia): Promise<StoredMedia> {
    return { url: `fake://stored/${media.filename}` };
  }
}

describe("UploadBannerMedia", () => {
  it("stores a real allowed image via the MediaStorage stand-in", async () => {
    const useCase = new UploadBannerMedia(new FakeMediaStorage());

    const result = await useCase.execute({ filename: "hero.png", mimeType: "image/png", data: REAL_PNG });

    expect(result.url).toBe("fake://stored/hero.png");
  });

  it("rejects an upload whose bytes aren't a real allowed image", async () => {
    const useCase = new UploadBannerMedia(new FakeMediaStorage());

    await expect(
      useCase.execute({ filename: "hero.png", mimeType: "image/png", data: Buffer.from("not-an-image") })
    ).rejects.toThrow(UnsupportedMediaTypeError);
  });
});
