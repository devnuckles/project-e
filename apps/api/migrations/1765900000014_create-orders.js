/* eslint-disable @typescript-eslint/no-var-requires */
exports.shorthands = undefined;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.up = (pgm) => {
  // specs/checkout.md "Data and API" orders table, plus a small number of
  // implementation-necessary additions beyond the spec's own column list
  // (documented inline below, flagged in the build report too):
  //   - id is app-generated (passed in, no DEFAULT) because PlaceOrder must
  //     mint the id *before* calling Inventory's ReserveStock (which needs
  //     an orderId to scope its ledger reference), before this row exists —
  //     same precedent as CustomerOtpCode's app-generated id.
  //   - payment_gateway_session_key: correlates the async SSLCommerz
  //     init/ipn round trip back to this order without trusting anything
  //     the IPN payload itself claims about which order it's for.
  //   - cancelled_reason: free-text reason recorded by CancelOrder
  //     (customer/staff cancel or confirmation-timeout), not in the spec's
  //     column list but needed to make a cancelled order's cause legible.
  //   - updated_at: same convention as every other mutable table in this
  //     codebase (products, variant_stock, ...).
  pgm.createTable("orders", {
    id: { type: "uuid", primaryKey: true },
    order_number: { type: "text", notNull: true },
    status: {
      type: "text",
      notNull: true,
      default: "pending_confirmation",
      check:
        "status IN ('pending_confirmation', 'confirmed', 'packed', 'dispatched', 'delivered', 'cancelled', 'refused', 'exchange')",
    },
    source: {
      type: "text",
      notNull: true,
      check: "source IN ('website', 'messenger', 'whatsapp', 'instagram', 'ai_agent', 'staff')",
    },
    idempotency_key: { type: "text", notNull: true },
    ai_draft: { type: "boolean", notNull: true, default: false },
    customer_name: { type: "text", notNull: true },
    customer_phone: { type: "text", notNull: true },
    address_line: { type: "text", notNull: true },
    district: { type: "text", notNull: true },
    thana: { type: "text", notNull: true },
    delivery_zone: { type: "text", notNull: true },
    delivery_charge_poisha: { type: "integer", notNull: true, check: "delivery_charge_poisha >= 0" },
    subtotal_poisha: { type: "integer", notNull: true, check: "subtotal_poisha >= 0" },
    total_poisha: { type: "integer", notNull: true, check: "total_poisha >= 0" },
    payment_method: { type: "text", notNull: true, check: "payment_method IN ('cod', 'online', 'advance_cod')" },
    payment_status: {
      type: "text",
      notNull: true,
      default: "unpaid",
      check: "payment_status IN ('unpaid', 'advance_paid', 'paid', 'failed')",
    },
    advance_paid_poisha: { type: "integer", notNull: true, default: 0, check: "advance_paid_poisha >= 0" },
    payment_gateway_session_key: { type: "text" },
    consent_terms_at: { type: "timestamptz", notNull: true },
    consent_marketing_at: { type: "timestamptz" },
    risk_flags: { type: "text[]", notNull: true, default: "{}" },
    cancelled_reason: { type: "text" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  // specs/checkout.md #8/#36 (idempotent submission): the DB-level
  // safety net — see place-order.ts's docblock for the full reasoning
  // (first checked by a read, this constraint is what actually prevents a
  // genuine double-create under a concurrent retry).
  pgm.addConstraint("orders", "orders_idempotency_key_unique", { unique: ["idempotency_key"] });
  pgm.addConstraint("orders", "orders_order_number_unique", { unique: ["order_number"] });
  pgm.addConstraint("orders", "orders_payment_gateway_session_key_unique", {
    unique: ["payment_gateway_session_key"],
  });

  // Ownership lookup (GET /orders/:order_number?phone=) and duplicate-order
  // detection (#7) both filter by these.
  pgm.createIndex("orders", "customer_phone");
  pgm.createIndex("orders", ["status", "created_at"]); // ConfirmationTimeoutWorker's due-query
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
exports.down = (pgm) => {
  pgm.dropTable("orders");
};
