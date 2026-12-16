import { describe, expect, it } from "bun:test";
import { DeactivateVariant } from "./deactivate-variant";
import { NotFoundDomainError } from "../../shared/domain/domain-error";
import { VariantHasOpenReservationsError } from "../domain/catalog.errors";
import { FakeProductVariantRepository, FakeVariantStockReader, buildVariant } from "./testing/fakes";

describe("DeactivateVariant", () => {
  it("deactivates an existing variant with no open reservations", async () => {
    const variants = new FakeProductVariantRepository();
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    const stock = new FakeVariantStockReader();
    stock.setReserved("v1", 0);
    const deactivate = new DeactivateVariant(variants, stock);

    await deactivate.execute({ variantId: "v1" });

    expect((await variants.findById("v1"))?.active).toBe(false);
  });

  it("404s a variant that doesn't exist", async () => {
    const variants = new FakeProductVariantRepository();
    const stock = new FakeVariantStockReader();
    const deactivate = new DeactivateVariant(variants, stock);

    await expect(deactivate.execute({ variantId: "missing" })).rejects.toThrow(NotFoundDomainError);
  });

  it("blocks deactivation while the variant has open reservations (spec #13)", async () => {
    const variants = new FakeProductVariantRepository();
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    const stock = new FakeVariantStockReader();
    stock.setReserved("v1", 3);
    const deactivate = new DeactivateVariant(variants, stock);

    await expect(deactivate.execute({ variantId: "v1" })).rejects.toThrow(VariantHasOpenReservationsError);
    expect((await variants.findById("v1"))?.active).toBe(true);
  });

  it("fails open (allows deactivation) when reserved count is unknown", async () => {
    const variants = new FakeProductVariantRepository();
    variants.seed(buildVariant({ id: "v1", productId: "p1" }));
    const stock = new FakeVariantStockReader();
    const deactivate = new DeactivateVariant(variants, stock);

    await deactivate.execute({ variantId: "v1" });

    expect((await variants.findById("v1"))?.active).toBe(false);
  });
});
