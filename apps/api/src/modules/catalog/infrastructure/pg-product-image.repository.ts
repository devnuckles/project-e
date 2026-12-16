import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { ProductImage, type ProductImageProps } from "../domain/product-image.entity";
import type { ProductImageRepository } from "../domain/ports/product-image.repository";

interface ProductImageRow extends QueryResultRow {
  id: string;
  product_id: string;
  url: string;
  alt_text_bn: string | null;
  alt_text_en: string | null;
  position: number;
  is_video: boolean;
}

@Injectable()
export class PgProductImageRepository implements ProductImageRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async listByProductId(productId: string): Promise<readonly ProductImage[]> {
    const result = await this.pool.query<ProductImageRow>(
      "SELECT * FROM product_images WHERE product_id = $1 ORDER BY position",
      [productId]
    );
    return result.rows.map(toEntity);
  }

  async create(image: ProductImage): Promise<void> {
    const props = image.toProps();
    await this.pool.query(
      `INSERT INTO product_images (id, product_id, url, alt_text_bn, alt_text_en, position, is_video)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [props.id, props.productId, props.url, props.altTextBn, props.altTextEn, props.position, props.isVideo]
    );
  }

  async save(image: ProductImage): Promise<void> {
    const props = image.toProps();
    await this.pool.query(
      `UPDATE product_images SET url = $2, alt_text_bn = $3, alt_text_en = $4, position = $5, is_video = $6 WHERE id = $1`,
      [props.id, props.url, props.altTextBn, props.altTextEn, props.position, props.isVideo]
    );
  }

  async delete(id: string): Promise<void> {
    await this.pool.query("DELETE FROM product_images WHERE id = $1", [id]);
  }
}

function toEntity(row: ProductImageRow): ProductImage {
  const props: ProductImageProps = {
    id: row.id,
    productId: row.product_id,
    url: row.url,
    altTextBn: row.alt_text_bn,
    altTextEn: row.alt_text_en,
    position: row.position,
    isVideo: row.is_video,
  };
  return new ProductImage(props);
}
