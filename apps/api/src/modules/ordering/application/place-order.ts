import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { GetVariantForOrder } from "../../catalog/application/get-variant-for-order";
import type { FeatureFlagReader } from "../../feature-flags/domain/ports/feature-flag-reader";
import { FEATURE_FLAGS_TOKENS } from "../../feature-flags/feature-flags.tokens";
import { ReleaseStock } from "../../inventory/application/release-stock";
import { ReserveStock } from "../../inventory/application/reserve-stock";
import { SoldOutError } from "../../inventory/domain/inventory.errors";
import { ConflictDomainError, FeatureDisabledDomainError, ValidationDomainError } from "../../shared/domain/domain-error";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { Order, type OrderProps } from "../domain/order.entity";
import { OrderItem, type OrderItemProps } from "../domain/order-item.entity";
import { buildLineSignature, lineSignaturesMatch } from "../domain/order-line-signature";
import type { DeliveryZoneRepository } from "../domain/ports/delivery-zone.repository";
import type { OrderRepository, OrderWithItems } from "../domain/ports/order.repository";
import type { OrderingUnitOfWork } from "../domain/ports/ordering-unit-of-work";
import type { PhoneBlocklist } from "../domain/ports/phone-blocklist";
import { normalizeBangladeshiPhone } from "../domain/phone";
import {
  AdvancePaymentRequiredError,
  CodNotAvailableError,
  ConsentRequiredError,
  RateLimitedError,
  UnsupportedDeliveryZoneError,
  VariantNotPurchasableError,
} from "../domain/ordering.errors";
import type { OrderLineRequest, OrderSource, PaymentMethod, RiskFlag } from "../domain/ordering.types";
import { ORDERING_TOKENS } from "../ordering.tokens";
import type { OrderingConfig } from "./ordering-config";

export interface PlaceOrderLineInput {
  readonly variantId: string;
  readonly quantity: number;
}

export interface PlaceOrderInput {
  readonly idempotencyKey: string;
  /** specs/checkout.md #10/#16: built so a future staff/AI-agent caller can reuse this exact use case with its own source tag, per the spec's "manual orders ... reuse this same contract" / "AI-drafted orders use this exact contract" requirements. */
  readonly source: OrderSource;
  readonly aiDraft?: boolean;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly addressLine: string;
  readonly district: string;
  readonly thana: string;
  readonly lines: readonly PlaceOrderLineInput[];
  readonly paymentMethod: PaymentMethod;
  readonly consentTermsAccepted: boolean;
  readonly consentMarketingAccepted?: boolean;
  /** specs/checkout.md #17: the caller's authenticated customer phone (from a valid customer access token), or null for a guest request. */
  readonly authenticatedCustomerPhone?: string | null;
  readonly ip: string;
  readonly now: Date;
}

export interface PlaceOrderResult {
  readonly order: OrderProps;
  readonly items: readonly OrderItemProps[];
  /** True when this call returned an order created by an earlier request with the same idempotency key, rather than creating a new one. */
  readonly idempotentReplay: boolean;
}

/**
 * specs/checkout.md #7-#10 — the core order-creation use case behind
 * `POST /checkout/order`, built reusable for a future staff/AI-agent caller
 * (see `source` on the input) exactly as the task asks.
 *
 * ## The transaction-boundary decision (read this before changing this file)
 *
 * Stock reservation (Inventory's `ReserveStock`) and order creation (this
 * module's own order-number reservation + `orders`/`order_items` insert)
 * are two separate database transactions, not one shared cross-context
 * transaction. This was the single most architecturally important call in
 * this build, and here is the reasoning:
 *
 * 1. `InventoryUnitOfWork.run` (see inventory/infrastructure/
 *    pg-inventory-unit-of-work.ts) opens its own `pool.connect()` +
 *    `BEGIN`/`COMMIT` internally and is not parameterised to accept an
 *    externally-supplied `PoolClient`. Making `ReserveStock` participate in
 *    someone else's transaction would require changing Inventory's
 *    `InventoryUnitOfWork` port to optionally accept an external client —
 *    not a large change, but a real one to an already-shipped, already-
 *    tested module, for a benefit (one fully atomic cross-context
 *    transaction) that a compensating action already delivers safely (see
 *    below). The task explicitly allows touching Inventory "if composing
 *    them cleanly requires it ... but minimal, not a rewrite" — here it
 *    simply isn't required, so Inventory is left untouched.
 * 2. Instead: `ReserveStock.execute` runs first and commits independently.
 *    If it throws `SoldOutError`, no order row is ever created — the first
 *    acceptance criterion ("An order is never created unless stock was
 *    actually reserved for every line") holds trivially, because order
 *    creation hasn't started yet.
 * 3. If reservation succeeds, this module's own transaction
 *    (`OrderingUnitOfWork.run`, mirroring `InventoryUnitOfWork.run`'s
 *    shape exactly) reserves the order number and inserts `orders` +
 *    `order_items`. If *that* transaction fails for any reason — a genuine
 *    DB error, or a concurrent idempotency-key race (see below) — this
 *    method runs a **compensating `ReleaseStock` call** for the same
 *    `orderId`/lines before surfacing the failure, undoing exactly the
 *    reservation it just made (and only that one — see point 4).
 * 4. The known gap this leaves: between step 2 committing and step 3's
 *    compensation running, stock is reserved but no order row exists yet.
 *    If the process crashes in that exact window (not merely "the insert
 *    fails" — an actual crash/kill, since any ordinary thrown error is
 *    still caught and compensated), that reservation is orphaned: it has
 *    no order to be released by `ConfirmationTimeoutWorker` later, because
 *    `ReleaseStock`/`CancelOrder` both key off an order that was never
 *    created. This is a real, narrow, documented limitation of not having
 *    one shared transaction — a human should decide whether a periodic
 *    "orphaned reservation" reconciliation job (comparing `stock_ledger`
 *    `reserve` rows against `orders` by the `orderId` embedded in the
 *    ledger's `reference_id`) is worth building later. It is out of scope
 *    here.
 * 5. **Idempotency-key race** (checkout.md #8, test case 7): two concurrent
 *    requests carrying the *same* `Idempotency-Key` each generate their
 *    *own* `orderId` (since each is a separate in-flight call to this
 *    method) and so each successfully reserves its own stock under its own
 *    `orderId` — this is intentional, not a bug, because at reservation
 *    time neither request yet knows it's a loser. Whichever request's
 *    `orders` insert commits first wins; the other's insert hits the
 *    `orders_idempotency_key_unique` constraint. `PgOrderRepository.insert`
 *    catches that specific violation under a `SAVEPOINT` (the exact
 *    SAVEPOINT-vs-bare-try/catch lesson `PgStockLedgerRepository
 *    .insertIfAbsent` documents — a bare try/catch would poison the whole
 *    transaction, including the order-number counter increment already
 *    done in the same transaction) and returns `"idempotency_conflict"`
 *    instead of throwing, so the surrounding transaction still commits
 *    cleanly (burning one order-number sequence value, which is fine —
 *    the spec requires unique+sequential, not gapless). This method then
 *    releases *its own* reservation (compensating only the loser's stock,
 *    never touching the winner's — they're scoped to different `orderId`s
 *    so `ReleaseStock`'s ledger-reference scoping keeps them independent)
 *    and returns the *winner's* order, fetched by the shared idempotency
 *    key, as an `idempotentReplay: true` result — exactly the same shape
 *    a fresh creation returns, per the spec's "returns the original order
 *    rather than creating a second one."
 * 6. A second, narrower manifestation of the same race: the loser's
 *    `ReserveStock` call itself can throw `SoldOutError` if the winner
 *    already consumed the last unit under the same line set. Before
 *    surfacing that as a customer-facing "sold out," this method re-checks
 *    `findByIdempotencyKey` once — if the winner has already committed, the
 *    loser's "sold out" was actually "you already placed this order,"
 *    and this returns the winner's order instead of a false sold-out error.
 */
@Injectable()
export class PlaceOrder {
  private readonly logger = new Logger(PlaceOrder.name);

  constructor(
    @Inject(ORDERING_TOKENS.OrderRepository) private readonly orders: OrderRepository,
    @Inject(ORDERING_TOKENS.DeliveryZoneRepository) private readonly deliveryZones: DeliveryZoneRepository,
    @Inject(ORDERING_TOKENS.OrderingUnitOfWork) private readonly uow: OrderingUnitOfWork,
    @Inject(ORDERING_TOKENS.PhoneBlocklist) private readonly phoneBlocklist: PhoneBlocklist,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    @Inject(ORDERING_TOKENS.Config) private readonly config: OrderingConfig,
    private readonly getVariantForOrder: GetVariantForOrder,
    private readonly reserveStock: ReserveStock,
    private readonly releaseStock: ReleaseStock,
    @Inject(FEATURE_FLAGS_TOKENS.Reader) private readonly featureFlags: FeatureFlagReader
  ) {}

  async execute(input: PlaceOrderInput): Promise<PlaceOrderResult> {
    if (!input.authenticatedCustomerPhone && !(await this.featureFlags.isEnabled("checkout.guest_checkout"))) {
      throw new FeatureDisabledDomainError("Sign in to place an order — guest checkout is currently turned off.");
    }

    const ipAllowed = await this.rateLimiter.consume(
      `checkout:ip:${input.ip}`,
      this.config.checkoutRateLimit.perIp,
      input.now
    );
    if (!ipAllowed) throw new RateLimitedError();

    if (!input.consentTermsAccepted) {
      throw new ConsentRequiredError();
    }
    if (input.lines.length === 0) {
      throw new ValidationDomainError("At least one order line is required.");
    }
    for (const line of input.lines) {
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        throw new ValidationDomainError(`Quantity for variant ${line.variantId} must be a positive integer.`);
      }
      if (line.quantity > this.config.maxQuantityPerLine) {
        throw new ValidationDomainError(
          `Quantity for variant ${line.variantId} exceeds the per-line limit of ${this.config.maxQuantityPerLine}.`
        );
      }
    }

    const normalizedPhone = normalizeBangladeshiPhone(input.customerPhone);

    const phoneAllowed = await this.rateLimiter.consume(
      `checkout:phone:${normalizedPhone}`,
      this.config.checkoutRateLimit.perPhone,
      input.now
    );
    if (!phoneAllowed) throw new RateLimitedError();

    // checkout.md #8: a repeated idempotency key short-circuits everything below.
    const existingByKey = await this.orders.findByIdempotencyKey(input.idempotencyKey);
    if (existingByKey) {
      return toResult(existingByKey, true);
    }

    const zone = await this.deliveryZones.findByDistrictThana(input.district, input.thana);
    if (!zone) {
      throw new UnsupportedDeliveryZoneError(input.district, input.thana);
    }
    if (!zone.codEnabled && input.paymentMethod === "cod") {
      throw new CodNotAvailableError();
    }
    if (zone.advanceRequired && input.paymentMethod === "cod") {
      throw new AdvancePaymentRequiredError();
    }

    const lineInputs: readonly OrderLineRequest[] = input.lines.map((l) => ({
      variantId: l.variantId,
      quantity: l.quantity,
    }));
    const variantInfo = await this.getVariantForOrder.executeBulk(lineInputs.map((l) => l.variantId));

    const orderId = randomUUID();
    const itemsProps: OrderItemProps[] = [];
    let subtotalPoisha = 0;
    for (const line of lineInputs) {
      const info = variantInfo.get(line.variantId);
      if (!info || !info.variantActive || info.productStatus !== "published") {
        throw new VariantNotPurchasableError(line.variantId);
      }
      const lineTotalPoisha = info.pricePoisha * line.quantity;
      subtotalPoisha += lineTotalPoisha;
      itemsProps.push({
        id: randomUUID(),
        orderId,
        variantId: line.variantId,
        sku: info.sku,
        size: info.size,
        quantity: line.quantity,
        unitPricePoisha: info.pricePoisha,
        lineTotalPoisha,
      });
    }

    const deliveryChargePoisha = zone.deliveryChargePoisha;
    const totalPoisha = subtotalPoisha + deliveryChargePoisha;

    const riskFlags = await this.evaluateRiskFlags({
      phone: normalizedPhone,
      district: input.district,
      addressLine: input.addressLine,
      totalPoisha,
      lines: lineInputs,
      now: input.now,
    });

    try {
      await this.reserveStock.execute({
        orderId,
        lines: lineInputs.map((l) => ({ variantId: l.variantId, qty: l.quantity })),
      });
    } catch (err) {
      if (err instanceof SoldOutError) {
        // See docblock point 6: this may be the idempotency race, not a real sell-out.
        const maybeWinner = await this.orders.findByIdempotencyKey(input.idempotencyKey);
        if (maybeWinner) return toResult(maybeWinner, true);
      }
      throw err;
    }

    const orderPropsBase: Omit<OrderProps, "orderNumber"> = {
      id: orderId,
      status: "pending_confirmation",
      source: input.source,
      idempotencyKey: input.idempotencyKey,
      aiDraft: input.aiDraft ?? false,
      customerName: input.customerName,
      customerPhone: normalizedPhone,
      addressLine: input.addressLine,
      district: input.district,
      thana: input.thana,
      deliveryZone: zone.zoneName,
      deliveryChargePoisha,
      subtotalPoisha,
      totalPoisha,
      paymentMethod: input.paymentMethod,
      paymentStatus: "unpaid",
      advancePaidPoisha: 0,
      paymentGatewaySessionKey: null,
      consentTermsAt: input.now,
      consentMarketingAt: input.consentMarketingAccepted ? input.now : null,
      riskFlags,
      cancelledReason: null,
      createdAt: input.now,
      updatedAt: input.now,
    };

    try {
      const outcome = await this.uow.run(async (tx) => {
        const orderNumber = await tx.orderNumbers.nextOrderNumber(input.now.getUTCFullYear());
        const order = new Order({ ...orderPropsBase, orderNumber });
        const items = itemsProps.map((p) => new OrderItem(p));
        const insertResult = await tx.orders.insert(order, items);
        return { insertResult, order, items };
      });

      if (outcome.insertResult === "idempotency_conflict") {
        await this.compensateRelease(orderId, lineInputs, "idempotency_key_race_loser");
        const winner = await this.orders.findByIdempotencyKey(input.idempotencyKey);
        if (winner) return toResult(winner, true);
        // Should not happen (the constraint violation implies a row with this key exists), but never silently succeed.
        throw new ConflictDomainError(
          "Order creation conflicted on idempotency key, but the original order could not be located."
        );
      }

      return toResult({ order: outcome.order, items: outcome.items }, false);
    } catch (err) {
      if (err instanceof ConflictDomainError) throw err;
      await this.compensateRelease(orderId, lineInputs, "order_creation_failed");
      throw err;
    }
  }

  private async compensateRelease(
    orderId: string,
    lines: readonly OrderLineRequest[],
    reason: string
  ): Promise<void> {
    try {
      await this.releaseStock.execute({
        orderId,
        lines: lines.map((l) => ({ variantId: l.variantId, qty: l.quantity })),
        reason,
      });
    } catch (releaseErr) {
      this.logger.error(
        `Compensating ReleaseStock failed for order ${orderId} (reason: ${reason}) — stock may be left reserved with no order to release it later: ${
          releaseErr instanceof Error ? releaseErr.message : String(releaseErr)
        }`
      );
    }
  }

  private async evaluateRiskFlags(input: {
    phone: string;
    district: string;
    addressLine: string;
    totalPoisha: number;
    lines: readonly OrderLineRequest[];
    now: Date;
  }): Promise<RiskFlag[]> {
    const since = new Date(input.now.getTime() - this.config.duplicateOrderWindowMinutes * 60 * 1000);
    const [blocklisted, priorOrderCount, recentLines] = await Promise.all([
      this.phoneBlocklist.isBlocked(input.phone),
      this.orders.countPriorOrdersForPhone(input.phone),
      this.orders.findRecentOrderLinesForPhone(input.phone, since),
    ]);

    const flags: RiskFlag[] = [];
    if (blocklisted) flags.push("blocklisted_phone");
    if (input.addressLine.trim().length < this.config.incompleteAddressMinLength) {
      flags.push("incomplete_address");
    }

    const candidateSignature = buildLineSignature(input.lines);
    const isDuplicate = [...recentLines.values()].some((lines) =>
      lineSignaturesMatch(buildLineSignature(lines), candidateSignature)
    );
    if (isDuplicate) flags.push("duplicate_order");

    const isFirstOrder = priorOrderCount === 0;
    const isHighValue = input.totalPoisha >= this.config.highValueThresholdPoisha;
    const isOutsideDhaka = input.district.trim().toLowerCase() !== "dhaka";
    if (isFirstOrder && isHighValue && isOutsideDhaka) {
      flags.push("first_time_high_value_order_outside_dhaka");
    }

    return flags;
  }
}

function toResult(withItems: OrderWithItems, idempotentReplay: boolean): PlaceOrderResult {
  return {
    order: withItems.order.toProps(),
    items: withItems.items.map((i) => i.toProps()),
    idempotentReplay,
  };
}
