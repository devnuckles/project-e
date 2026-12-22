import { describe, expect, it } from "bun:test";
import { UnsupportedMediaTypeError } from "../../shared/domain/media.errors";
import { AddProductImage } from "./add-product-image";
import { ReorderProductImages } from "./reorder-product-images";
import { RemoveProductImage } from "./remove-product-image";
import { FakeMediaStorage, FakeProductImageRepository, FakeProductRepository, buildImage, buildProduct } from "./testing/fakes";

const REAL_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe("Product image use cases", () => {
  it("appends new images to the end of the ordering", async () => {
    const products = new FakeProductRepository();
    const images = new FakeProductImageRepository();
    const mediaStorage = new FakeMediaStorage();
    products.seed(buildProduct({ id: "p1" }));
    images.seed(buildImage({ id: "i1", productId: "p1", position: 0 }));
    const add = new AddProductImage(products, images, mediaStorage);

    const added = await add.execute({
      productId: "p1",
      media: { filename: "front.jpg", mimeType: "image/jpeg", data: REAL_JPEG },
    });

    expect(added.toProps().position).toBe(1);
    expect(mediaStorage.uploaded).toHaveLength(1);
  });

  it("rejects an upload whose bytes aren't a real allowed image (e.g. SVG)", async () => {
    const products = new FakeProductRepository();
    const images = new FakeProductImageRepository();
    const mediaStorage = new FakeMediaStorage();
    products.seed(buildProduct({ id: "p1" }));
    const add = new AddProductImage(products, images, mediaStorage);

    await expect(
      add.execute({
        productId: "p1",
        media: { filename: "logo.svg", mimeType: "image/svg+xml", data: Buffer.from("<svg></svg>") },
      })
    ).rejects.toThrow(UnsupportedMediaTypeError);
    expect(mediaStorage.uploaded).toHaveLength(0);
  });

  it("reorders images per the given id order", async () => {
    const images = new FakeProductImageRepository();
    images.seed(buildImage({ id: "i1", productId: "p1", position: 0 }));
    images.seed(buildImage({ id: "i2", productId: "p1", position: 1 }));
    const reorder = new ReorderProductImages(images);

    await reorder.execute({ productId: "p1", orderedImageIds: ["i2", "i1"] });

    const ordered = await images.listByProductId("p1");
    expect(ordered.map((i) => i.id)).toEqual(["i2", "i1"]);
  });

  it("removes an image", async () => {
    const images = new FakeProductImageRepository();
    images.seed(buildImage({ id: "i1", productId: "p1" }));
    const remove = new RemoveProductImage(images);

    await remove.execute({ productId: "p1", imageId: "i1" });

    expect(await images.listByProductId("p1")).toHaveLength(0);
  });
});
