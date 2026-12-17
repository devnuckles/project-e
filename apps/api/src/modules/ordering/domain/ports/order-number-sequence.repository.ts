/**
 * specs/checkout.md "Data and API": `QE-YYYY-NNNNNN`, sequential, unique,
 * scoped per year. Only ever called through the transaction-scoped
 * instance inside `OrderingUnitOfWork.run` — see its docblock and
 * `PgOrderNumberSequenceRepository` for the single atomic
 * `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` this runs instead of a
 * read-then-write (which would race under concurrent order creation the
 * same way a bare `SELECT` + `UPDATE` would race on `variant_stock`).
 */
export interface OrderNumberSequenceRepository {
  /** Atomically reserves and returns the next formatted order number for `year`. */
  nextOrderNumber(year: number): Promise<string>;
}
