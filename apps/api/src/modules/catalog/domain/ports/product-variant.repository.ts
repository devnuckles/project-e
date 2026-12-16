import type { ProductVariant } from "../product-variant.entity";

export interface ProductVariantRepository {
  findById(id: string): Promise<ProductVariant | null>;
  findBySku(sku: string): Promise<ProductVariant | null>;
  listByProductId(productId: string): Promise<readonly ProductVariant[]>;
  save(variant: ProductVariant): Promise<void>;
  create(variant: ProductVariant): Promise<void>;
}
