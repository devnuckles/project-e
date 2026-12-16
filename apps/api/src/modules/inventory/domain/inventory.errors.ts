import { DomainError } from "../../shared/domain/domain-error";

/** specs/stock-reservation.md "Internal functions": reserveStock throws SoldOutError { sku, size }. */
export class SoldOutError extends DomainError {
  readonly code = "SOLD_OUT";
  constructor(
    readonly sku: string,
    readonly size: string
  ) {
    super(`"${sku}" (size ${size}) is sold out.`);
  }
}

/** specs/stock-reservation.md #9 and Edge cases: adjustment blocked by the CHECK (on_hand - reserved >= 0) constraint. */
export class StockBelowReservedError extends DomainError {
  readonly code = "STOCK_BELOW_RESERVED";
  constructor(readonly reservedCount: number) {
    super(`${reservedCount} unit(s) are reserved by open orders; cancel them first.`);
  }
}
