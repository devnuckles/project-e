import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { CATALOG_TOKENS } from "../../catalog/catalog.tokens";
import type { CategoryRepository } from "../../catalog/domain/ports/category.repository";
import type { ProductRepository } from "../../catalog/domain/ports/product.repository";
import { ConflictDomainError, NotFoundDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import { COUPONS_TOKENS } from "../coupons.tokens";
import type { Coupon, CouponScope, CouponType } from "../domain/coupon.types";
import type { CouponRepository } from "../domain/ports/coupon.repository";
import { validateValue } from "./create-coupon";

export interface UpdateCouponInput {
  readonly id: string;
  readonly code?: string;
  readonly type?: CouponType;
  readonly value?: number;
  readonly minOrderPoisha?: number | null;
  readonly maxUsesTotal?: number | null;
  readonly maxUsesPerCustomer?: number | null;
  readonly validFrom?: Date | null;
  readonly validUntil?: Date | null;
  readonly scope?: CouponScope;
  readonly scopeIds?: readonly string[];
  readonly active?: boolean;
  readonly actorId: string | null;
}

/**
 * specs/coupons.md #2/#8: edits never retroactively touch an
 * already-placed order's stored discount (Order itself owns its own frozen
 * `couponCode`/`discountPoisha`, never a live join to this table) — this
 * use case only ever edits the coupon row. `active` toggling off is the
 * only "deactivate," per #2's "no DELETE" rule — there is no delete here.
 */
@Injectable()
export class UpdateCoupon {
  constructor(
    @Inject(COUPONS_TOKENS.CouponRepository) private readonly coupons: CouponRepository,
    @Inject(CATALOG_TOKENS.CategoryRepository) private readonly categories: CategoryRepository,
    @Inject(CATALOG_TOKENS.ProductRepository) private readonly products: ProductRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: UpdateCouponInput): Promise<Coupon> {
    const existing = await this.coupons.findById(input.id);
    if (!existing) throw new NotFoundDomainError("Coupon not found.");
    const before = existing.toProps();

    const code = input.code !== undefined ? input.code.trim().toUpperCase() : existing.code;
    if (!code) throw new ValidationDomainError("Coupon code is required.");
    if (code !== existing.code && (await this.coupons.existsByCode(code, existing.id))) {
      throw new ConflictDomainError(`A coupon with code "${code}" already exists.`);
    }

    const type = input.type ?? existing.type;
    const value = input.value ?? existing.value;
    validateValue(type, value);

    const scope = input.scope ?? existing.scope;
    const scopeIds =
      scope === "all" ? [] : [...new Set(input.scopeIds ?? (scope === existing.scope ? existing.scopeIds : []))];
    if (scope !== "all" && scopeIds.length === 0) {
      throw new ValidationDomainError(`scopeIds is required when scope is "${scope}".`);
    }
    if (scope !== existing.scope || input.scopeIds !== undefined) {
      await this.validateScopeIds(scope, scopeIds);
    }

    const updated = existing.withUpdated({
      code,
      type,
      value,
      minOrderPoisha: input.minOrderPoisha !== undefined ? input.minOrderPoisha : existing.minOrderPoisha,
      maxUsesTotal: input.maxUsesTotal !== undefined ? input.maxUsesTotal : existing.maxUsesTotal,
      maxUsesPerCustomer:
        input.maxUsesPerCustomer !== undefined ? input.maxUsesPerCustomer : existing.maxUsesPerCustomer,
      validFrom: input.validFrom !== undefined ? input.validFrom : existing.validFrom,
      validUntil: input.validUntil !== undefined ? input.validUntil : existing.validUntil,
      scope,
      scopeIds,
      active: input.active !== undefined ? input.active : existing.active,
    });

    await this.coupons.update(updated);

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId,
      action: "coupon.updated",
      entityType: "coupon",
      entityId: updated.id,
      before: { code: before.code, type: before.type, value: before.value, active: before.active },
      after: { code: updated.code, type: updated.type, value: updated.value, active: updated.active },
    });

    return updated;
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
