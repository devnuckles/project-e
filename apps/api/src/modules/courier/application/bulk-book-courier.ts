import { Injectable } from "@nestjs/common";
import type { Courier } from "../domain/courier.types";
import { BookCourier } from "./book-courier";

export interface BulkBookCourierInput {
  readonly orderIds: readonly string[];
  readonly courierOverride?: Courier;
  readonly actorId: string | null;
  readonly now: Date;
}

export interface BulkBookCourierItemResult {
  readonly orderId: string;
  readonly success: boolean;
  readonly consignmentId?: string;
  readonly error?: string;
}

const CONCURRENCY_LIMIT = 5;

async function mapWithConcurrencyLimit<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    for (;;) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index]!);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/**
 * specs/courier-booking.md #5/#22/test case 3: loops `BookCourier` over
 * `order_ids[]` with a concurrency limit of 5 (per "Judgment calls locked
 * in for this build" — both couriers use this loop-with-a-limit approach
 * pending real bulk-API confirmation), and reports a per-order result array.
 *
 * Never all-or-nothing: each order's `BookCourier.execute` call is caught
 * individually, so one order's `ORDER_NOT_PACKED`/`ALREADY_BOOKED`/gateway
 * failure never blocks or rolls back any other order in the batch.
 */
@Injectable()
export class BulkBookCourier {
  constructor(private readonly bookCourier: BookCourier) {}

  async execute(input: BulkBookCourierInput): Promise<readonly BulkBookCourierItemResult[]> {
    return mapWithConcurrencyLimit(input.orderIds, CONCURRENCY_LIMIT, async (orderId): Promise<BulkBookCourierItemResult> => {
      try {
        const { booking } = await this.bookCourier.execute({
          orderId,
          courierOverride: input.courierOverride,
          actorId: input.actorId,
          now: input.now,
        });
        return { orderId, success: true, consignmentId: booking.toProps().consignmentId ?? undefined };
      } catch (err) {
        return { orderId, success: false, error: err instanceof Error ? err.message : String(err) };
      }
    });
  }
}
