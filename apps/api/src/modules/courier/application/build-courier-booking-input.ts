import type { AdminOrderResponse } from "../../ordering/application/ordering-read-models";
import type { CourierBookingInput } from "../domain/ports/courier-gateway";
import type { Courier } from "../domain/courier.types";
import type { CourierConfig } from "./courier-config";

/**
 * Pure mapping from an admin-facing order + resolved courier + computed COD
 * amount to the gateway's booking input (spec #3). Shared by `BookCourier`
 * (first attempt) and `RetryFailedCourierBookings` (later attempts against
 * the same order) so the field mapping only lives in one place.
 */
export function buildCourierBookingInput(
  order: AdminOrderResponse,
  courier: Courier,
  codAmountPoisha: number,
  config: CourierConfig
): CourierBookingInput {
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    recipientName: order.customerName,
    recipientPhone: order.customerPhone,
    addressLine: order.addressLine,
    district: order.district,
    thana: order.thana,
    codAmountPoisha,
    itemDescription: order.items.map((item) => `${item.sku} (${item.size}) x${item.quantity}`).join(", "),
    // See CourierConfig's docblock: no real per-variant weight exists yet.
    weightGrams:
      config.defaultItemWeightGrams * order.items.reduce((sum, item) => sum + item.quantity, 0) || config.defaultItemWeightGrams,
    pickupStoreName: config.pickupStoreName,
    pickupAddressLine: config.pickupAddressLine,
    pickupPhone: config.pickupPhone,
  };
}

/** spec #12: always computed server-side, never entered freehand by staff. */
export function computeCodAmountPoisha(order: AdminOrderResponse): number {
  return order.totalPoisha - order.advancePaidPoisha;
}
