import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { COURIER_TOKENS } from "../courier.tokens";
import type { CourierBooking } from "../domain/courier-booking.entity";
import { BookingNotFoundError, CourierGatewayError } from "../domain/courier.errors";
import type { CourierBookingRepository } from "../domain/ports/courier-booking.repository";
import type { CourierGateway } from "../domain/ports/courier-gateway";

export interface RefreshCourierStatusInput {
  readonly orderId: string;
  readonly actorId: string | null;
  readonly now: Date;
}

export interface RefreshCourierStatusResult {
  readonly booking: CourierBooking;
}

/**
 * specs/courier-booking.md #8, test case 6: the only status-sync mechanism
 * in scope for R1 — staff click "Refresh status", this calls the courier's
 * tracking endpoint synchronously and updates the stored status/timestamp.
 *
 * Edge cases: "Tracking endpoint itself is down during a manual refresh →
 * the order keeps its last known status plus an error message; a failed
 * refresh never overwrites good data with null/unknown." That's why
 * `updateStatus` is only ever called inside the `try` block, on a
 * successful gateway response — a thrown `CourierGatewayError` here leaves
 * the stored row completely untouched.
 */
@Injectable()
export class RefreshCourierStatus {
  constructor(
    @Inject(COURIER_TOKENS.BookingRepository) private readonly bookings: CourierBookingRepository,
    @Inject(COURIER_TOKENS.PathaoGateway) private readonly pathaoGateway: CourierGateway,
    @Inject(COURIER_TOKENS.SteadfastGateway) private readonly steadfastGateway: CourierGateway,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: RefreshCourierStatusInput): Promise<RefreshCourierStatusResult> {
    const booking = await this.bookings.findByOrderId(input.orderId);
    const consignmentId = booking?.toProps().consignmentId;
    if (!booking || !consignmentId) {
      throw new BookingNotFoundError();
    }

    const gateway = booking.courier === "pathao" ? this.pathaoGateway : this.steadfastGateway;
    const previousStatus = booking.status;

    let newStatus: string;
    try {
      const result = await gateway.refreshStatus(consignmentId);
      await this.bookings.updateStatus(booking.id, { status: result.status, statusCheckedAt: result.checkedAt });
      newStatus = result.status;
    } catch (err) {
      throw new CourierGatewayError(booking.courier, err instanceof Error ? err.message : String(err));
    }

    await this.auditLog.record({
      actorType: input.actorId ? "staff" : "system",
      actorId: input.actorId,
      action: "courier.status_refreshed",
      entityType: "order",
      entityId: input.orderId,
      before: { status: previousStatus },
      after: { status: newStatus },
    });

    const updated = await this.bookings.findByOrderId(input.orderId);
    if (!updated) {
      throw new BookingNotFoundError();
    }
    return { booking: updated };
  }
}
