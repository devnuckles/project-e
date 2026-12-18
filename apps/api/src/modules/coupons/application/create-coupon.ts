import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { CATALOG_TOKENS } from "../../catalog/catalog.tokens";
import type { CategoryRepository } from "../../catalog/domain/ports/category.repository";
import type { ProductRepository } from "../../catalog/domain/ports/product.repository";
import { ConflictDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { COUPONS_TOKENS } from "../coupons.tokens";
import { Coupon, type CouponScope, type CouponType } from "../domain/coupon.types";
import type { CouponRepository } from "../domain/ports/coupon.repository";

export interface CreateCouponInput {
  readonly code: string;
  readonly type: CouponType;
  readonly value: number;
  readonly minOrderPoisha?: number | null;
  readonly maxUsesTotal?: number | null;
  readonly maxUsesPerCustomer?: number | null;
  readonly validFrom?: Date | null;
  readonly validUntil?: Date | null;
  readonly scope?: CouponScope;
  readonly scopeIds?: readonly string[];
  readonly actorId: string | null;
}

/** specs/coupons.md #1/#2: code/type/value required, everything else defaults to "no restriction." Owner/Manager only (enforced by the controller's @Roles). */
@Injectable()
export class CreateCoupon {
  constructor(
    @Inject(COUPONS_TOKENS.CouponRepository) private readonly coupons: CouponRepository,
    @Inject(CATALOG_TOKENS.CategoryRepository) private readonly categories: CategoryRepository,
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: CreateCouponInput): Promise<Coupon> {
    const code = input.code.trim().toUpperCase();
    if (!code) throw new ValidationDomainError("Coupon code is required.");

    validateValue(input.type, input.value);

    if (await this.coupons.existsByCode(code)) {
      throw new ConflictDomainError(`A coupon with code "${code}" already exists.`);
    }

    const scope = input.scope ?? "all";
    const scopeIds = scope === "all" ? [] : [...new Set(input.scopeIds ?? [])];
    if (scope !== "all" && scopeIds.length === 0) {
      throw new ValidationDomainError(`scopeIds is required when scope is "${scope}".`);
    }
    await this.validateScopeIds(scope, scopeIds);

    const now = new Date();
    const coupon = new Coupon({
      id: randomUUID(),
      code,
      type: input.type,
      value: input.value,
      minOrderPoisha: input.minOrderPoisha ?? null,
      maxUsesTotal: input.maxUsesTotal ?? null,
      usesTotal: 0,
      maxUsesPerCustomer: input.maxUsesPerCustomer ?? null,
      validFrom: input.validFrom ?? null,
      validUntil: input.validUntil ?? null,
      scope,
      scopeIds,
      active: true,
      createdBy: input.actorId,
      createdAt: now,
      updatedAt: now,
    });

    await this.coupons.create(coupon);

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId,
      action: "coupon.created",
      entityType: "coupon",
      entityId: coupon.id,
      before: null,
      after: { code: coupon.code, type: coupon.type, value: coupon.value, active: coupon.active },
    });

    return coupon;
  }

  private async validateScopeIds(scope: CouponScope, scopeIds: readonly string[]): Promise<void> {
    if (scope === "all") return;
    for (const id of scopeIds) {
      const exists = scope === "category" ? await this.categories.findById(id) : await this.products.findById(id);
      if (!exists) {
        throw new ValidationDomainError(
          `${scope === "category" ? "Category" : "Product"} id "${id}" does not exist.`
        );
      }
    }
  }
}

/** specs/coupons.md #1: percent 1-100 integer; fixed a positive poisha integer. Shared with UpdateCoupon. */
export function validateValue(type: CouponType, value: number): void {
  if (!Number.isInteger(value)) {
    throw new ValidationDomainError("Coupon value must be a whole number.");
  }
  if (type === "percent" && (value < 1 || value > 100)) {
    throw new ValidationDomainError("A percent coupon's value must be from 1 to 100.");
  }
  if (type === "fixed" && value <= 0) {
    throw new ValidationDomainError("A fixed coupon's value must be a positive poisha amount.");
  }
}
