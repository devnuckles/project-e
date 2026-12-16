import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { ProductVariant, type ProductVariantProps } from "../domain/product-variant.entity";
import type { ProductVariantRepository } from "../domain/ports/product-variant.repository";

interface ProductVariantRow extends QueryResultRow {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  colour: string;
  price_poisha: number;
  compare_at_price_poisha: number | null;
  active: boolean;
}

@Injectable()
export class PgProductVariantRepository implements ProductVariantRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<ProductVariant | null> {
    const result = await this.pool.query<ProductVariantRow>("SELECT * FROM product_variants WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async findBySku(sku: string): Promise<ProductVariant | null> {
    const result = await this.pool.query<ProductVariantRow>("SELECT * FROM product_variants WHERE sku = $1", [sku]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async listByProductId(productId: string): Promise<readonly ProductVariant[]> {
    const result = await this.pool.query<ProductVariantRow>(
      "SELECT * FROM product_variants WHERE product_id = $1 ORDER BY size, colour",
      [productId]
    );
    return result.rows.map(toEntity);
  }

  async save(variant: ProductVariant): Promise<void> {
    const props = variant.toProps();
    await this.pool.query(
      `UPDATE product_variants SET
         sku = $2, size = $3, colour = $4, price_poisha = $5, compare_at_price_poisha = $6, active = $7
       WHERE id = $1`,
      [props.id, props.sku, props.size, props.colour, props.pricePoisha, props.compareAtPricePoisha, props.active]
    );
  }

  async create(variant: ProductVariant): Promise<void> {
    const props = variant.toProps();
    await this.pool.query(
      `INSERT INTO product_variants (id, product_id, sku, size, colour, price_poisha, compare_at_price_poisha, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        props.id,
        props.productId,
        props.sku,
        props.size,
        props.colour,
        props.pricePoisha,
        props.compareAtPricePoisha,
        props.active,
      ]
    );
  }
}

function toEntity(row: ProductVariantRow): ProductVariant {
  const props: ProductVariantProps = {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    size: row.size,
    colour: row.colour,
    pricePoisha: row.price_poisha,
    compareAtPricePoisha: row.compare_at_price_poisha,
    active: row.active,
  };
  return new ProductVariant(props);
}
