import { z } from "zod";

// GET /orders/:order_number?phone= takes the order number as a bare string
// route param with no format validation server-side (orders.controller.ts) —
// so this is just a "did you type something" guard, not a format check.
export const orderNumberSchema = z.string().trim().min(1, "Enter your order number.");
