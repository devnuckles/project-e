import type { ProductImage } from "../product-image.entity";

export interface ProductImageRepository {
  listByProductId(productId: string): Promise<readonly ProductImage[]>;
  create(image: ProductImage): Promise<void>;
  save(image: ProductImage): Promise<void>;
  delete(id: string): Promise<void>;
}
