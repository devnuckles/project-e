import { describe, expect, it } from "bun:test";
import { DeactivateVariant } from "./deactivate-variant";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { FakeProductVariantRepository, buildVariant } from "./testing/fakes";

describe("DeactivateVariant", () => {
  it("deactivates an existing variant", async () => {
    const variants = new FakeProductVariantRepository();
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    const deactivate = new DeactivateVariant(variants);

    await deactivate.execute({ variantId: "v1" });

    expect((await variants.findById("v1"))?.active).toBe(false);
  });

  it("404s a variant that doesn't exist", async () => {
    const variants = new FakeProductVariantRepository();
    const deactivate = new DeactivateVariant(variants);

    await expect(deactivate.execute({ variantId: "missing" })).rejects.toThrow(NotFoundDomainError);
  });
});
