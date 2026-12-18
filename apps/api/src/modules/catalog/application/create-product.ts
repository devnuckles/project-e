import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { CATALOG_TOKENS } from "../catalog.tokens";
import { SlugAlreadyExistsError } from "../domain/catalog.errors";
import { Product } from "../domain/product.entity";
import type { ProductRepository } from "../domain/ports/product.repository";

export interface CreateProductInput {
  readonly slug: string;
  readonly categoryId: string;
  readonly titleBn?: string | null;
  readonly titleEn?: string | null;
  readonly descriptionBn?: string | null;
  readonly descriptionEn?: string | null;
  readonly fit?: string | null;
  readonly fabricComposition?: string | null;
  readonly fabricWeightGsm?: number | null;
  readonly shippingWeightGrams?: number | null;
  readonly careNotesBn?: string | null;
  readonly careNotesEn?: string | null;
  readonly qcDate?: Date | null;
  readonly qcStitchingNotes?: string | null;
  readonly sizeChartId?: string | null;
  readonly featured?: boolean;
  readonly metaTitleBn?: string | null;
  readonly metaTitleEn?: string | null;
  readonly metaDescriptionBn?: string | null;
  readonly metaDescriptionEn?: string | null;
}

/** specs/catalog.md #1. New products always start as draft — publishing is a separate, gated step (#3). */
@Injectable()
export class CreateProduct {
  constructor(@Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository) {}

  async execute(input: CreateProductInput): Promise<Product> {
    if (await this.products.existsWithSlug(input.slug)) {
      throw new SlugAlreadyExistsError(input.slug);
    }

    const now = new Date();
    const product = new Product({
      id: randomUUID(),
      slug: input.slug,
      categoryId: input.categoryId,
      titleBn: input.titleBn ?? null,
      titleEn: input.titleEn ?? null,
      descriptionBn: input.descriptionBn ?? null,
      descriptionEn: input.descriptionEn ?? null,
      fit: input.fit ?? null,
      fabricComposition: input.fabricComposition ?? null,
      fabricWeightGsm: input.fabricWeightGsm ?? null,
      shippingWeightGrams: input.shippingWeightGrams ?? null,
      careNotesBn: input.careNotesBn ?? null,
      careNotesEn: input.careNotesEn ?? null,
      qcDate: input.qcDate ?? null,
      qcStitchingNotes: input.qcStitchingNotes ?? null,
      sizeChartId: input.sizeChartId ?? null,
      status: "draft",
      scheduledPublishAt: null,
      featured: input.featured ?? false,
      publishedAt: null,
      metaTitleBn: input.metaTitleBn ?? null,
      metaTitleEn: input.metaTitleEn ?? null,
      metaDescriptionBn: input.metaDescriptionBn ?? null,
      metaDescriptionEn: input.metaDescriptionEn ?? null,
      createdAt: now,
      updatedAt: now,
    });

    await this.products.create(product);
    return product;
  }
}
