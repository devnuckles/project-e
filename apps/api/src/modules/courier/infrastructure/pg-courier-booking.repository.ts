import type { Pool, QueryResultRow } from "pg";
import { CourierBooking, type CourierBookingProps } from "../domain/courier-booking.entity";
import type { Courier, CourierTrackingStatus } from "../domain/courier.types";
import type {
  CompleteBookingPatch,
  CourierBookingRepository,
  InsertCourierBookingInput,
  RetryFailurePatch,
  StatusUpdatePatch,
} from "../domain/ports/courier-booking.repository";

/** Postgres's unique_violation SQLSTATE code — see pg-order.repository.ts's precedent. */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolationOn(err: unknown, constraintName: string): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === UNIQUE_VIOLATION &&
    (err as { constraint?: string }).constraint === constraintName
  );
}

interface CourierBookingRow extends QueryResultRow {
  id: string;
  order_id: string;
  courier: Courier;
  consignment_id: string | null;
  tracking_code: string | null;
  status: CourierTrackingStatus;
  status_checked_at: Date | null;
  cod_amount_poisha: number;
  booked_by: string | null;
  booked_at: Date | null;
  last_error: string | null;
  retry_count: number;
  next_retry_at: Date | null;
  needs_manual_retry: boolean;
  created_at: Date;
  updated_at: Date;
}

/** specs/courier-booking.md "Data and API": courier_bookings. Parameterized SQL only, same style as PgOrderRepository. */
export class PgCourierBookingRepository implements CourierBookingRepository {
  constructor(private readonly db: Pool) {}

  async findByOrderId(orderId: string): Promise<CourierBooking | null> {
    return this.findOne("order_id", orderId);
  }

  async findById(id: string): Promise<CourierBooking | null> {
    return this.findOne("id", id);
  }

  async findByConsignmentId(consignmentId: string): Promise<CourierBooking | null> {
    return this.findOne("consignment_id", consignmentId);
  }

  private async findOne(column: "id" | "order_id" | "consignment_id", value: string): Promise<CourierBooking | null> {
    const result = await this.db.query<CourierBookingRow>(`SELECT * FROM courier_bookings WHERE ${column} = $1`, [value]);
    const row = result.rows[0];
    return row ? new CourierBooking(toProps(row)) : null;
  }

  async insert(input: InsertCourierBookingInput): Promise<"inserted" | "already_booked"> {
    try {
      await this.db.query(
        `INSERT INTO courier_bookings (
          id, order_id, courier, consignment_id, tracking_code, status, cod_amount_poisha,
          booked_by, booked_at, last_error, retry_count, next_retry_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          input.id,
          input.orderId,
          input.courier,
          input.consignmentId,
          input.trackingCode,
          input.status,
          input.codAmountPoisha,
          input.bookedBy,
          input.bookedAt,
          input.lastError ?? null,
          input.retryCount ?? 0,
          input.nextRetryAt ?? null,
        ]
      );
      return "inserted";
    } catch (err) {
      if (isUniqueViolationOn(err, "courier_bookings_order_id_unique")) {
        return "already_booked";
      }
      throw err;
    }
  }

  async updateStatus(bookingId: string, patch: StatusUpdatePatch): Promise<void> {
    await this.db.query(
      `UPDATE courier_bookings SET status = $2, status_checked_at = $3, updated_at = now() WHERE id = $1`,
      [bookingId, patch.status, patch.statusCheckedAt]
    );
  }

  async recordFailure(bookingId: string, patch: RetryFailurePatch): Promise<void> {
    await this.db.query(
      `UPDATE courier_bookings
       SET last_error = $2, retry_count = $3, next_retry_at = $4, needs_manual_retry = $5, updated_at = now()
       WHERE id = $1`,
      [bookingId, patch.lastError, patch.retryCount, patch.nextRetryAt, patch.needsManualRetry]
    );
  }

  async completeBooking(bookingId: string, patch: CompleteBookingPatch): Promise<void> {
    await this.db.query(
      `UPDATE courier_bookings
       SET consignment_id = $2, tracking_code = $3, status = $4, booked_at = $5,
           last_error = NULL, retry_count = 0, next_retry_at = NULL, needs_manual_retry = false, updated_at = now()
       WHERE id = $1`,
      [bookingId, patch.consignmentId, patch.trackingCode, patch.status, patch.bookedAt]
    );
  }

  async listNeedingRetry(now: Date): Promise<readonly CourierBooking[]> {
    const result = await this.db.query<CourierBookingRow>(
      `SELECT * FROM courier_bookings
       WHERE needs_manual_retry = false AND next_retry_at IS NOT NULL AND next_retry_at <= $1`,
      [now]
    );
    return result.rows.map((row) => new CourierBooking(toProps(row)));
  }
}

function toProps(row: CourierBookingRow): CourierBookingProps {
  return {
    id: row.id,
    orderId: row.order_id,
    courier: row.courier,
    consignmentId: row.consignment_id,
    trackingCode: row.tracking_code,
    status: row.status,
    statusCheckedAt: row.status_checked_at,
    codAmountPoisha: row.cod_amount_poisha,
    bookedBy: row.booked_by,
    bookedAt: row.booked_at,
    lastError: row.last_error,
    retryCount: row.retry_count,
    nextRetryAt: row.next_retry_at,
    needsManualRetry: row.needs_manual_retry,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
