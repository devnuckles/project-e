import { Inject, Injectable } from "@nestjs/common";
import type { Pool, QueryResultRow } from "pg";
import { PG_POOL } from "../../shared/infrastructure/pg-pool.provider";
import { Product, type ProductProps } from "../domain/product.entity";
import type { ProductListFilter, ProductRepository } from "../domain/ports/product.repository";

interface ProductRow extends QueryResultRow {
  id: string;
  slug: string;
  category_id: string;
  title_bn: string | null;
  title_en: string | null;
  description_bn: string | null;
  description_en: string | null;
  fit: string | null;
  fabric_composition: string | null;
  fabric_weight_gsm: number | null;
  shipping_weight_grams: number | null;
  care_notes_bn: string | null;
  care_notes_en: string | null;
  qc_date: Date | null;
  qc_stitching_notes: string | null;
  size_chart_id: string | null;
  status: ProductProps["status"];
  scheduled_publish_at: Date | null;
  featured: boolean;
  published_at: Date | null;
  meta_title_bn: string | null;
  meta_title_en: string | null;
  meta_description_bn: string | null;
  meta_description_en: string | null;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class PgProductRepository implements ProductRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findById(id: string): Promise<Product | null> {
    const result = await this.pool.query<ProductRow>("SELECT * FROM products WHERE id = $1", [id]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const result = await this.pool.query<ProductRow>("SELECT * FROM products WHERE slug = $1", [slug]);
    return result.rows[0] ? toEntity(result.rows[0]) : null;
  }

  async existsWithSlug(slug: string, excludingId?: string): Promise<boolean> {
    const result = await this.pool.query<{ exists: boolean }>(
      excludingId
        ? "SELECT EXISTS(SELECT 1 FROM products WHERE slug = $1 AND id <> $2)"
        : "SELECT EXISTS(SELECT 1 FROM products WHERE slug = $1)",
      excludingId ? [slug, excludingId] : [slug]
    );
    return result.rows[0]?.exists ?? false;
  }

  async list(filter: ProductListFilter): Promise<readonly Product[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.status) {
      params.push(filter.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filter.categoryId) {
      params.push(filter.categoryId);
      conditions.push(`category_id = $${params.length}`);
    }
    if (filter.fit) {
      params.push(filter.fit);
      conditions.push(`fit = $${params.length}`);
    }
    if (filter.fabricComposition) {
      params.push(filter.fabricComposition);
      conditions.push(`fabric_composition = $${params.length}`);
    }
    if (filter.minPricePoisha !== undefined) {
      params.push(filter.minPricePoisha);
      conditions.push(
        `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = products.id AND v.price_poisha >= $${params.length})`
      );
    }
    if (filter.maxPricePoisha !== undefined) {
      params.push(filter.maxPricePoisha);
      conditions.push(
        `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = products.id AND v.price_poisha <= $${params.length})`
      );
    }
    if (filter.colour) {
      params.push(filter.colour);
      conditions.push(`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = products.id AND v.colour = $${params.length})`);
    }
    if (filter.featured !== undefined) {
      params.push(filter.featured);
      conditions.push(`featured = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy =
      filter.sort === "price_asc"
        ? "(SELECT MIN(price_poisha) FROM product_variants v WHERE v.product_id = products.id) ASC"
        : filter.sort === "price_desc"
          ? "(SELECT MIN(price_poisha) FROM product_variants v WHERE v.product_id = products.id) DESC"
          : "created_at DESC";

    const result = await this.pool.query<ProductRow>(`SELECT * FROM products ${where} ORDER BY ${orderBy}`, params);
    return result.rows.map(toEntity);
  }

  async listDueForScheduledPublish(now: Date): Promise<readonly Product[]> {
    const result = await this.pool.query<ProductRow>(
      "SELECT * FROM products WHERE status = 'scheduled' AND scheduled_publish_at <= $1",
      [now]
    );
    return result.rows.map(toEntity);
  }

  async save(product: Product): Promise<void> {
    const props = product.toProps();
    await this.pool.query(
      `UPDATE products SET
         slug = $2, category_id = $3, title_bn = $4, title_en = $5, description_bn = $6, description_en = $7,
         fit = $8, fabric_composition = $9, fabric_weight_gsm = $10, care_notes_bn = $11, care_notes_en = $12,
         qc_date = $13, qc_stitching_notes = $14, size_chart_id = $15, status = $16, scheduled_publish_at = $17,
         meta_title_bn = $18, meta_title_en = $19, meta_description_bn = $20, meta_description_en = $21,
         updated_at = $22, shipping_weight_grams = $23, featured = $24, published_at = $25
       WHERE id = $1`,
      [
        props.id,
        props.slug,
        props.categoryId,
        props.titleBn,
        props.titleEn,
        props.descriptionBn,
        props.descriptionEn,
        props.fit,
        props.fabricComposition,
        props.fabricWeightGsm,
        props.careNotesBn,
        props.careNotesEn,
        props.qcDate,
        props.qcStitchingNotes,
        props.sizeChartId,
        props.status,
        props.scheduledPublishAt,
        props.metaTitleBn,
        props.metaTitleEn,
        props.metaDescriptionBn,
        props.metaDescriptionEn,
        props.updatedAt,
        props.shippingWeightGrams,
        props.featured,
        props.publishedAt,
      ]
    );
  }

  async create(product: Product): Promise<void> {
    const props = product.toProps();
    await this.pool.query(
      `INSERT INTO products (
         id, slug, category_id, title_bn, title_en, description_bn, description_en,
         fit, fabric_composition, fabric_weight_gsm, care_notes_bn, care_notes_en,
         qc_date, qc_stitching_notes, size_chart_id, status, scheduled_publish_at,
         meta_title_bn, meta_title_en, meta_description_bn, meta_description_en,
         created_at, updated_at, shipping_weight_grams, featured, published_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)`,
      [
        props.id,
        props.slug,
        props.categoryId,
        props.titleBn,
        props.titleEn,
        props.descriptionBn,
        props.descriptionEn,
        props.fit,
        props.fabricComposition,
        props.fabricWeightGsm,
        props.careNotesBn,
        props.careNotesEn,
        props.qcDate,
        props.qcStitchingNotes,
        props.sizeChartId,
        props.status,
        props.scheduledPublishAt,
        props.metaTitleBn,
        props.metaTitleEn,
        props.metaDescriptionBn,
        props.metaDescriptionEn,
        props.createdAt,
        props.updatedAt,
        props.shippingWeightGrams,
        props.featured,
        props.publishedAt,
      ]
    );
  }

  async countReferencingSizeChart(sizeChartId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM products WHERE size_chart_id = $1",
      [sizeChartId]
    );
    return Number(result.rows[0]?.count ?? "0");
  }
}

function toEntity(row: ProductRow): Product {
  const props: ProductProps = {
    id: row.id,
    slug: row.slug,
    categoryId: row.category_id,
    titleBn: row.title_bn,
    titleEn: row.title_en,
    descriptionBn: row.description_bn,
    descriptionEn: row.description_en,
    fit: row.fit,
    fabricComposition: row.fabric_composition,
    fabricWeightGsm: row.fabric_weight_gsm,
    shippingWeightGrams: row.shipping_weight_grams,
    careNotesBn: row.care_notes_bn,
    careNotesEn: row.care_notes_en,
    qcDate: row.qc_date,
    qcStitchingNotes: row.qc_stitching_notes,
    sizeChartId: row.size_chart_id,
    status: row.status,
    scheduledPublishAt: row.scheduled_publish_at,
    featured: row.featured,
    publishedAt: row.published_at,
    metaTitleBn: row.meta_title_bn,
    metaTitleEn: row.meta_title_en,
    metaDescriptionBn: row.meta_description_bn,
    metaDescriptionEn: row.meta_description_en,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return new Product(props);
}
