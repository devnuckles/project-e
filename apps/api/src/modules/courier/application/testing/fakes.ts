import type { AuditLogEntry, AuditLogRepository } from "../../../shared/domain/audit-log.entity";
import type { FeatureFlagReader } from "../../../feature-flags/domain/ports/feature-flag-reader";
import { CourierBooking, type CourierBookingProps } from "../../domain/courier-booking.entity";
import { CourierWebhookEvent, type CourierWebhookEventProps } from "../../domain/courier-webhook-event.entity";
import type { Courier } from "../../domain/courier.types";
import type {
  CompleteBookingPatch,
  CourierBookingRepository,
  InsertCourierBookingInput,
  RetryFailurePatch,
  StatusUpdatePatch,
} from "../../domain/ports/courier-booking.repository";
import type {
  CourierDistrictDefault,
  CourierDistrictDefaultRepository,
} from "../../domain/ports/courier-district-default.repository";
import type {
  CourierBookingInput,
  CourierBookResult,
  CourierGateway,
  CourierStatusResult,
} from "../../domain/ports/courier-gateway";
import type {
  CourierWebhookEventRepository,
  InsertCourierWebhookEventInput,
} from "../../domain/ports/courier-webhook-event.repository";
import type { LabelGenerator, LabelOrderInput } from "../../domain/ports/label-generator";
import type { CourierConfig } from "../courier-config";

/** In-memory fakes for every Courier port — same pattern as Ordering's/Identity's testing/fakes.ts. */

export class FakeCourierBookingRepository implements CourierBookingRepository {
  private readonly byId = new Map<string, CourierBookingProps>();

  /** Mirrors Ordering's FakeOrderRepository.seed(entity) convention — takes the entity, stores its props. */
  seed(booking: CourierBooking): void {
    this.byId.set(booking.id, booking.toProps());
  }

  async findByOrderId(orderId: string): Promise<CourierBooking | null> {
    for (const props of this.byId.values()) {
      if (props.orderId === orderId) return new CourierBooking(props);
    }
    return null;
  }

  async findById(id: string): Promise<CourierBooking | null> {
    const props = this.byId.get(id);
    return props ? new CourierBooking(props) : null;
  }

  async findByConsignmentId(consignmentId: string): Promise<CourierBooking | null> {
    for (const props of this.byId.values()) {
      if (props.consignmentId === consignmentId) return new CourierBooking(props);
    }
    return null;
  }

  /** Faithfully reproduces the real unique constraint on order_id — see courier-booking.repository.ts's docblock. */
  async insert(input: InsertCourierBookingInput): Promise<"inserted" | "already_booked"> {
    for (const props of this.byId.values()) {
      if (props.orderId === input.orderId) {
        return "already_booked";
      }
    }
    const now = new Date();
    this.byId.set(input.id, {
      id: input.id,
      orderId: input.orderId,
      courier: input.courier,
      consignmentId: input.consignmentId,
      trackingCode: input.trackingCode,
      status: input.status,
      statusCheckedAt: null,
      codAmountPoisha: input.codAmountPoisha,
      bookedBy: input.bookedBy,
      bookedAt: input.bookedAt,
      lastError: input.lastError ?? null,
      retryCount: input.retryCount ?? 0,
      nextRetryAt: input.nextRetryAt ?? null,
      needsManualRetry: false,
      createdAt: now,
      updatedAt: now,
    });
    return "inserted";
  }

  async updateStatus(bookingId: string, patch: StatusUpdatePatch): Promise<void> {
    const props = this.byId.get(bookingId);
    if (!props) return;
    this.byId.set(bookingId, {
      ...props,
      status: patch.status,
      statusCheckedAt: patch.statusCheckedAt,
      updatedAt: new Date(),
    });
  }

  async recordFailure(bookingId: string, patch: RetryFailurePatch): Promise<void> {
    const props = this.byId.get(bookingId);
    if (!props) return;
    this.byId.set(bookingId, {
      ...props,
      lastError: patch.lastError,
      retryCount: patch.retryCount,
      nextRetryAt: patch.nextRetryAt,
      needsManualRetry: patch.needsManualRetry,
      updatedAt: new Date(),
    });
  }

  async completeBooking(bookingId: string, patch: CompleteBookingPatch): Promise<void> {
    const props = this.byId.get(bookingId);
    if (!props) return;
    this.byId.set(bookingId, {
      ...props,
      consignmentId: patch.consignmentId,
      trackingCode: patch.trackingCode,
      status: patch.status,
      bookedAt: patch.bookedAt,
      lastError: null,
      retryCount: 0,
      nextRetryAt: null,
      needsManualRetry: false,
      updatedAt: new Date(),
    });
  }

  async listNeedingRetry(now: Date): Promise<readonly CourierBooking[]> {
    return [...this.byId.values()]
      .filter((p) => !p.needsManualRetry && p.nextRetryAt !== null && p.nextRetryAt <= now)
      .map((p) => new CourierBooking(p));
  }
}

export class FakeCourierWebhookEventRepository implements CourierWebhookEventRepository {
  private readonly byId = new Map<string, CourierWebhookEventProps>();

  async findByCourierAndEventId(courier: Courier, eventIdOrHash: string): Promise<CourierWebhookEvent | null> {
    for (const props of this.byId.values()) {
      if (props.courier === courier && props.eventIdOrHash === eventIdOrHash) return new CourierWebhookEvent(props);
    }
    return null;
  }

  async insert(input: InsertCourierWebhookEventInput): Promise<void> {
    this.byId.set(input.id, {
      id: input.id,
      courier: input.courier,
      eventIdOrHash: input.eventIdOrHash,
      consignmentId: input.consignmentId,
      payload: input.payload,
      receivedAt: input.receivedAt,
      processed: false,
    });
  }

  async markProcessed(id: string): Promise<void> {
    const props = this.byId.get(id);
    if (!props) return;
    this.byId.set(id, { ...props, processed: true });
  }

  get all(): readonly CourierWebhookEventProps[] {
    return [...this.byId.values()];
  }
}

export class FakeCourierDistrictDefaultRepository implements CourierDistrictDefaultRepository {
  private readonly byDistrict = new Map<string, CourierDistrictDefault>();

  async findAll(): Promise<readonly CourierDistrictDefault[]> {
    return [...this.byDistrict.values()];
  }

  async findByDistrict(district: string): Promise<CourierDistrictDefault | null> {
    return this.byDistrict.get(district) ?? null;
  }

  async upsert(district: string, courier: Courier, updatedBy: string | null): Promise<CourierDistrictDefault> {
    const entry: CourierDistrictDefault = { district, courier, updatedAt: new Date(), updatedBy };
    this.byDistrict.set(district, entry);
    return entry;
  }
}

/** Always simulates success with an obviously-fake consignment id — controllable to simulate downtime for test cases 4/5. */
export class FakeCourierGateway implements CourierGateway {
  private failBookTimes = 0;
  private failRefresh = false;
  readonly bookCalls: CourierBookingInput[] = [];
  private counter = 0;

  /** Makes the next `n` `book()` calls throw (simulated downtime), then succeed again. */
  failNextBookings(n: number): void {
    this.failBookTimes = n;
  }

  failRefreshStatus(fail: boolean): void {
    this.failRefresh = fail;
  }

  async book(input: CourierBookingInput): Promise<CourierBookResult> {
    this.bookCalls.push(input);
    if (this.failBookTimes > 0) {
      this.failBookTimes -= 1;
      throw new Error("Simulated courier API downtime");
    }
    this.counter += 1;
    return { consignmentId: `FAKE-CONSIGNMENT-${this.counter}`, trackingCode: `FAKE-TRACK-${this.counter}`, status: "booked" };
  }

  async refreshStatus(_consignmentId: string): Promise<CourierStatusResult> {
    if (this.failRefresh) {
      throw new Error("Simulated tracking endpoint downtime");
    }
    return { status: "in_transit", checkedAt: new Date() };
  }
}

export class FakeLabelGenerator implements LabelGenerator {
  async generateLabel(_booking: CourierBooking, _order: LabelOrderInput): Promise<Buffer> {
    return Buffer.from("fake-label-pdf");
  }

  async generateInvoice(_order: LabelOrderInput, _booking: CourierBooking): Promise<Buffer> {
    return Buffer.from("fake-invoice-pdf");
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

export function buildCourierConfig(overrides: Partial<CourierConfig> = {}): CourierConfig {
  const defaults: CourierConfig = {
    pickupStoreName: "Queen's Export — Dhanmondi Store",
    pickupAddressLine: "House 1, Road 1, Dhanmondi",
    pickupPhone: "+8801700000000",
    defaultItemWeightGrams: 400,
    retryBackoffMinutes: [1, 5, 15, 60],
    maxRetryAttempts: 4,
  };
  return { ...defaults, ...overrides };
}

export function buildCourierBooking(overrides: Partial<CourierBookingProps> & { id: string; orderId: string }): CourierBooking {
  const now = new Date("2026-01-01T00:00:00Z");
  const defaults: CourierBookingProps = {
    id: overrides.id,
    orderId: overrides.orderId,
    courier: "pathao",
    consignmentId: "FAKE-CONSIGNMENT-1",
    trackingCode: "FAKE-TRACK-1",
    status: "booked",
    statusCheckedAt: null,
    codAmountPoisha: 150000,
    bookedBy: "staff-1",
    bookedAt: now,
    lastError: null,
    retryCount: 0,
    nextRetryAt: null,
    needsManualRetry: false,
    createdAt: now,
    updatedAt: now,
  };
  return new CourierBooking({ ...defaults, ...overrides });
}
