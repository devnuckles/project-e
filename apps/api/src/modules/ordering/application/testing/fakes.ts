import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import type { FeatureFlagReader } from "../../../feature-flags/domain/ports/feature-flag-reader";
import { FakeCouponRepository } from "../../../coupons/application/testing/fakes";
import { Order, type OrderProps } from "../../domain/order.entity";
import { OrderItem, type OrderItemProps } from "../../domain/order-item.entity";
import type {
  OrderListFilter,
  OrderPaymentPatch,
  OrderRepository,
  OrderStatusPatch,
  OrderWithItems,
} from "../../domain/ports/order.repository";
import type { OrderNumberSequenceRepository } from "../../domain/ports/order-number-sequence.repository";
import type {
  CouponRedemptionPort,
  OrderCreationTransaction,
  OrderingUnitOfWork,
} from "../../domain/ports/ordering-unit-of-work";
import type { DeliveryZoneInput, DeliveryZoneRepository } from "../../domain/ports/delivery-zone.repository";
import type { PhoneBlocklist } from "../../domain/ports/phone-blocklist";
import type { ShippingSettingsRepository } from "../../domain/ports/shipping-settings.repository";
import type {
  InitPaymentSessionInput,
  PaymentGateway,
  PaymentSession,
  PaymentVerificationResult,
  VerifyTransactionInput,
} from "../../domain/ports/payment-gateway";
import type {
  DeliveryZone,
  OrderLineRequest,
  OrderStatus,
  PaymentStatus,
  ShippingSettings,
} from "../../domain/ordering.types";
import type { OrderingConfig } from "../ordering-config";

/** In-memory fakes for every Ordering port — same pattern as Identity's/Catalog's/Inventory's. */

interface StoredOrder {
  props: OrderProps;
  items: readonly OrderItemProps[];
}

export class FakeOrderRepository implements OrderRepository {
  private readonly byId = new Map<string, StoredOrder>();

  seed(order: Order, items: readonly OrderItem[] = []): void {
    this.byId.set(order.id, { props: order.toProps(), items: items.map((i) => i.toProps()) });
  }

  async findById(id: string): Promise<OrderWithItems | null> {
    const stored = this.byId.get(id);
    return stored ? toOrderWithItems(stored) : null;
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderWithItems | null> {
    for (const stored of this.byId.values()) {
      if (stored.props.orderNumber === orderNumber) return toOrderWithItems(stored);
    }
    return null;
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<OrderWithItems | null> {
    for (const stored of this.byId.values()) {
      if (stored.props.idempotencyKey === idempotencyKey) return toOrderWithItems(stored);
    }
    return null;
  }

  async findByPaymentSessionKey(sessionKey: string): Promise<OrderWithItems | null> {
    for (const stored of this.byId.values()) {
      if (stored.props.paymentGatewaySessionKey === sessionKey) return toOrderWithItems(stored);
    }
    return null;
  }

  async countPriorOrdersForPhone(phone: string): Promise<number> {
    return [...this.byId.values()].filter((s) => s.props.customerPhone === phone).length;
  }

  async findRecentOrderLinesForPhone(
    phone: string,
    since: Date
  ): Promise<ReadonlyMap<string, readonly OrderLineRequest[]>> {
    const result = new Map<string, readonly OrderLineRequest[]>();
    for (const stored of this.byId.values()) {
      if (stored.props.customerPhone !== phone) continue;
      if (stored.props.createdAt < since) continue;
      result.set(
        stored.props.id,
        stored.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
      );
    }
    return result;
  }

  async findPendingOlderThan(cutoff: Date): Promise<readonly Order[]> {
    return [...this.byId.values()]
      .filter((s) => s.props.status === "pending_confirmation" && s.props.createdAt < cutoff)
      .map((s) => new Order(s.props));
  }

  /** Faithfully reproduces the real search/sort semantics (specs/order-management.md's test cases depend on it). */
  async list(filter: OrderListFilter): Promise<readonly OrderWithItems[]> {
    let results = [...this.byId.values()];

    if (filter.status) {
      results = results.filter((s) => s.props.status === filter.status);
    }
    if (filter.source) {
      results = results.filter((s) => s.props.source === filter.source);
    }
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      results = results.filter(
        (s) =>
          s.props.orderNumber.toLowerCase().includes(needle) ||
          s.props.customerPhone.toLowerCase().includes(needle) ||
          s.props.customerName.toLowerCase().includes(needle)
      );
    }

    results = [...results].sort((a, b) =>
      filter.sort === "oldest"
        ? a.props.createdAt.getTime() - b.props.createdAt.getTime()
        : b.props.createdAt.getTime() - a.props.createdAt.getTime()
    );

    return results.map(toOrderWithItems);
  }

  /** Faithfully reproduces the real unique constraint on idempotency_key — see order.repository.ts's docblock. */
  async insert(order: Order, items: readonly OrderItem[]): Promise<"inserted" | "idempotency_conflict"> {
    const props = order.toProps();
    for (const stored of this.byId.values()) {
      if (stored.props.idempotencyKey === props.idempotencyKey) {
        return "idempotency_conflict";
      }
    }
    this.byId.set(order.id, { props, items: items.map((i) => i.toProps()) });
    return "inserted";
  }

  /** Faithfully reproduces the real conditional `UPDATE ... WHERE status = :from` — see reserve-stock.test.ts's top comment for why a sequential fake proxy is a valid stand-in for the concurrent-transaction guarantee. */
  async transitionStatus(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    patch?: OrderStatusPatch
  ): Promise<boolean> {
    const stored = this.byId.get(orderId);
    if (!stored || stored.props.status !== fromStatus) return false;
    stored.props = {
      ...stored.props,
      status: toStatus,
      cancelledReason: patch?.cancelledReason ?? stored.props.cancelledReason,
      updatedAt: new Date(),
    };
    return true;
  }

  async transitionPaymentStatus(
    orderId: string,
    fromPaymentStatus: PaymentStatus,
    toPaymentStatus: PaymentStatus,
    patch?: OrderPaymentPatch
  ): Promise<boolean> {
    const stored = this.byId.get(orderId);
    if (!stored || stored.props.paymentStatus !== fromPaymentStatus) return false;
    stored.props = {
      ...stored.props,
      paymentStatus: toPaymentStatus,
      advancePaidPoisha: patch?.advancePaidPoisha ?? stored.props.advancePaidPoisha,
      updatedAt: new Date(),
    };
    return true;
  }

  async setPaymentSessionKey(orderId: string, sessionKey: string): Promise<void> {
    const stored = this.byId.get(orderId);
    if (!stored) return;
    stored.props = { ...stored.props, paymentGatewaySessionKey: sessionKey, updatedAt: new Date() };
  }

  /** Internal-only: lets FakeOrderingUnitOfWork simulate a transaction rollback. */
  snapshot(): Map<string, StoredOrder> {
    return new Map([...this.byId].map(([id, s]) => [id, { props: { ...s.props }, items: [...s.items] }]));
  }

  /** Internal-only: lets FakeOrderingUnitOfWork simulate a transaction rollback. */
  restore(snapshot: Map<string, StoredOrder>): void {
    this.byId.clear();
    for (const [id, s] of snapshot) this.byId.set(id, s);
  }
}

function toOrderWithItems(stored: StoredOrder): OrderWithItems {
  return {
    order: new Order(stored.props),
    items: stored.items.map((i) => new OrderItem(i)),
  };
}

export class FakeOrderNumberSequenceRepository implements OrderNumberSequenceRepository {
  private readonly nextSeqByYear = new Map<number, number>();

  async nextOrderNumber(year: number): Promise<string> {
    const next = this.nextSeqByYear.get(year) ?? 1;
    this.nextSeqByYear.set(year, next + 1);
    return `QE-${year}-${String(next).padStart(6, "0")}`;
  }

  /** Internal-only: lets FakeOrderingUnitOfWork simulate a transaction rollback. */
  snapshot(): Map<number, number> {
    return new Map(this.nextSeqByYear);
  }

  /** Internal-only: lets FakeOrderingUnitOfWork simulate a transaction rollback. */
  restore(snapshot: Map<number, number>): void {
    this.nextSeqByYear.clear();
    for (const [year, seq] of snapshot) this.nextSeqByYear.set(year, seq);
  }
}

/**
 * Mirrors FakeInventoryUnitOfWork: snapshots before `work`, restores on
 * throw — see that class's docblock for why this is what makes the
 * rollback-on-failure tests meaningful. `coupons` defaults to a fresh
 * `FakeCouponRepository` (unused by any test that never passes a
 * couponCode) but can be swapped for a shared instance so a test can seed
 * a coupon and later assert on its redemption count.
 */
export class FakeOrderingUnitOfWork implements OrderingUnitOfWork {
  constructor(
    private readonly orders: FakeOrderRepository,
    private readonly orderNumbers: FakeOrderNumberSequenceRepository,
    private readonly coupons: CouponRedemptionPort = new FakeCouponRepository()
  ) {}

  async run<T>(work: (tx: OrderCreationTransaction) => Promise<T>): Promise<T> {
    const ordersSnapshot = this.orders.snapshot();
    const sequenceSnapshot = this.orderNumbers.snapshot();
    try {
      return await work({ orders: this.orders, orderNumbers: this.orderNumbers, coupons: this.coupons });
    } catch (err) {
      this.orders.restore(ordersSnapshot);
      this.orderNumbers.restore(sequenceSnapshot);
      throw err;
    }
  }
}

let fakeDeliveryZoneIdCounter = 0;

export class FakeDeliveryZoneRepository implements DeliveryZoneRepository {
  private readonly zones: DeliveryZone[] = [];

  seed(zone: DeliveryZone): void {
    this.zones.push(zone);
  }

  async findByDistrictThana(district: string, thana: string): Promise<DeliveryZone | null> {
    const normalize = (s: string) => s.trim().toLowerCase();
    return (
      this.zones.find((z) => normalize(z.district) === normalize(district) && normalize(z.thana) === normalize(thana)) ??
      null
    );
  }

  async findById(id: string): Promise<DeliveryZone | null> {
    return this.zones.find((z) => z.id === id) ?? null;
  }

  async list(): Promise<readonly DeliveryZone[]> {
    return [...this.zones];
  }

  async create(input: DeliveryZoneInput): Promise<DeliveryZone> {
    fakeDeliveryZoneIdCounter += 1;
    const zone: DeliveryZone = { id: `fake-zone-${fakeDeliveryZoneIdCounter}`, ...input };
    this.zones.push(zone);
    return zone;
  }

  async update(id: string, input: DeliveryZoneInput): Promise<DeliveryZone | null> {
    const index = this.zones.findIndex((z) => z.id === id);
    if (index === -1) return null;
    const updated: DeliveryZone = { id, ...input };
    this.zones[index] = updated;
    return updated;
  }
}

export class FakeShippingSettingsRepository implements ShippingSettingsRepository {
  private settings: ShippingSettings = { freeShippingThresholdPoisha: null };

  async get(): Promise<ShippingSettings> {
    return this.settings;
  }

  async update(settings: ShippingSettings): Promise<ShippingSettings> {
    this.settings = settings;
    return this.settings;
  }
}

/** In-memory double for PlaceOrder's tests — controllable for tests that need a blocked phone, unlike the real CustomersBackedPhoneBlocklist. */
export class FakePhoneBlocklist implements PhoneBlocklist {
  private readonly blocked = new Set<string>();

  block(phone: string): void {
    this.blocked.add(phone);
  }

  async isBlocked(phone: string): Promise<boolean> {
    return this.blocked.has(phone);
  }
}

/** Fully controllable per sessionKey, so tests can simulate both a verified payment and a forged/tampered/failed one (test cases 2, 3, 4, 9). */
export class FakePaymentGateway implements PaymentGateway {
  private readonly verificationResults = new Map<string, PaymentVerificationResult>();
  readonly initCalls: InitPaymentSessionInput[] = [];
  private sessionCounter = 0;

  setVerificationResult(sessionKey: string, result: PaymentVerificationResult): void {
    this.verificationResults.set(sessionKey, result);
  }

  async initSession(input: InitPaymentSessionInput): Promise<PaymentSession> {
    this.initCalls.push(input);
    this.sessionCounter += 1;
    const sessionKey = `fake-session-${this.sessionCounter}`;
    return { redirectUrl: `https://fake-sslcommerz.test/pay/${sessionKey}`, sessionKey };
  }

  async verifyTransaction(input: VerifyTransactionInput): Promise<PaymentVerificationResult> {
    return this.verificationResults.get(input.sessionKey) ?? { outcome: "not_found" };
  }
}

export class FakeAuditLogRepository implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];

  async record(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }
}

/** Defaults every flag to enabled, matching the real registry's defaults — tests override per-key to exercise the disabled path. */
export class FakeFeatureFlagReader implements FeatureFlagReader {
  constructor(private readonly overrides: Record<string, boolean> = {}) {}

  async isEnabled(key: string): Promise<boolean> {
    return this.overrides[key] ?? true;
  }
}

export function buildOrder(overrides: Partial<OrderProps> & { id: string }): Order {
  const now = new Date("2026-01-01T00:00:00Z");
  const defaults: OrderProps = {
    id: overrides.id,
    orderNumber: `QE-2026-${overrides.id.padStart(6, "0").slice(-6)}`,
    status: "pending_confirmation",
    source: "website",
    idempotencyKey: `idem-${overrides.id}`,
    aiDraft: false,
    customerName: "Test Customer",
    customerPhone: "+8801712345678",
    addressLine: "House 1, Road 1, Block A",
    district: "Dhaka",
    thana: "Dhanmondi",
    deliveryZone: "Dhaka Metro",
    deliveryChargePoisha: 7000,
    couponCode: null,
    discountPoisha: 0,
    subtotalPoisha: 150000,
    totalPoisha: 157000,
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    advancePaidPoisha: 0,
    paymentGatewaySessionKey: null,
    consentTermsAt: now,
    consentMarketingAt: null,
    riskFlags: [],
    cancelledReason: null,
    createdAt: now,
    updatedAt: now,
  };
  return new Order({ ...defaults, ...overrides });
}

export function buildOrderingConfig(overrides: Partial<OrderingConfig> = {}): OrderingConfig {
  const defaults: OrderingConfig = {
    confirmationTimeoutHours: 24,
    duplicateOrderWindowMinutes: 30,
    highValueThresholdPoisha: 500_000,
    incompleteAddressMinLength: 10,
    maxQuantityPerLine: 20,
    defaultItemWeightGrams: 400,
    checkoutRateLimit: {
      perIp: { max: 100, windowSeconds: 900 },
      perPhone: { max: 100, windowSeconds: 900 },
    },
    quoteRateLimit: { perIp: { max: 100, windowSeconds: 900 } },
    trackingRateLimit: { perIp: { max: 100, windowSeconds: 900 } },
  };
  return { ...defaults, ...overrides };
}

export function buildOrderItem(overrides: Partial<OrderItemProps> & { id: string; orderId: string }): OrderItem {
  const defaults: OrderItemProps = {
    id: overrides.id,
    orderId: overrides.orderId,
    variantId: `variant-${overrides.id}`,
    sku: `SKU-${overrides.id}`,
    size: "M",
    quantity: 1,
    unitPricePoisha: 150000,
    lineTotalPoisha: 150000,
  };
  return new OrderItem({ ...defaults, ...overrides });
}
