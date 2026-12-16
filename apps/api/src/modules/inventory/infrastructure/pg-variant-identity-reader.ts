import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import type { VariantIdentity, VariantIdentityReader } from "../domain/ports/variant-identity-reader";

interface VariantIdentityRow extends QueryResultRow {
  sku: string;
  size: string;
}

/** Reads Catalog's product_variants table — see the port's docblock for why Inventory reads it directly. */
@Injectable()
export class PgVariantIdentityReader implements VariantIdentityReader {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async getIdentity(variantId: string): Promise<VariantIdentity | null> {
    const result = await this.pool.query<VariantIdentityRow>(
      "SELECT sku, size FROM product_variants WHERE id = $1",
      [variantId]
    );
    return result.rows[0] ?? null;
  }
}
