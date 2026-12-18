import { z } from "zod";

/**
 * Fails fast on boot if required config is missing/malformed, instead of
 * surfacing as a confusing runtime error on the first request that needs
 * it (e.g. a login attempt discovering JWT_ACCESS_SECRET is unset).
 */
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  CORS_ALLOWED_ORIGINS: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  STAFF_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CUSTOMER_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(90),
  CUSTOMER_OTP_TTL_MINUTES: z.coerce.number().int().positive().default(5),
  TOTP_ISSUER: z.string().min(1).default("Queen's Export"),
  TOTP_SECRET_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, "TOTP_SECRET_ENCRYPTION_KEY must be 32 random bytes as hex (64 chars)"),
  OTP_CODE_HASH_SECRET: z.string().min(16),
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  TOTP_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  TOTP_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  OTP_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  // specs/checkout.md and specs/stock-reservation.md #7 — see
  // ordering/application/ordering-config.ts for the reasoning behind each
  // default (several are documented judgment calls, not spec-given numbers).
  CHECKOUT_CONFIRMATION_TIMEOUT_HOURS: z.coerce.number().int().positive().default(24),
  CHECKOUT_DUPLICATE_WINDOW_MINUTES: z.coerce.number().int().positive().default(30),
  CHECKOUT_HIGH_VALUE_THRESHOLD_POISHA: z.coerce.number().int().positive().default(500_000),
  CHECKOUT_INCOMPLETE_ADDRESS_MIN_LENGTH: z.coerce.number().int().positive().default(10),
  CHECKOUT_MAX_QTY_PER_LINE: z.coerce.number().int().positive().default(20),
  CHECKOUT_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(10),
  CHECKOUT_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  CHECKOUT_QUOTE_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(30),
  CHECKOUT_QUOTE_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  ORDER_TRACKING_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(20),
  ORDER_TRACKING_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  // specs/courier-booking.md — see courier/application/courier-config.ts for
  // the reasoning behind defaultItemWeightGrams (no real per-variant weight
  // exists yet, documented judgment call).
  COURIER_PICKUP_STORE_NAME: z.string().min(1).default("Queen's Export"),
  COURIER_PICKUP_ADDRESS_LINE: z.string().min(1).default("Store address not yet configured in Settings"),
  COURIER_PICKUP_PHONE: z.string().min(1).default("+8800000000000"),
  COURIER_DEFAULT_ITEM_WEIGHT_GRAMS: z.coerce.number().int().positive().default(400),
  COURIER_WEBHOOK_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(60),
  COURIER_WEBHOOK_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(1),
  // #10: Steadfast's bearer token on the callback URL — Owner-only secret
  // (Settings → Payments and couriers), never exposed to the client/logs.
  // The placeholder default only matters in dev; it rejects every real
  // webhook call until an Owner sets a real value in production.
  STEADFAST_WEBHOOK_TOKEN: z.string().min(1).default("dev-steadfast-webhook-token-not-configured"),
  // specs/store-settings.md "Security notes" — encrypts payment_credentials
  // .value_encrypted at rest (AES-256-GCM), same hex-32-bytes shape as
  // TOTP_SECRET_ENCRYPTION_KEY but a separate key: never reused across
  // cryptographic purposes.
  SETTINGS_CREDENTIAL_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, "SETTINGS_CREDENTIAL_ENCRYPTION_KEY must be 32 random bytes as hex (64 chars)"),
  // specs/dashboard-reports.md #1 — see reporting/application/reporting-config.ts
  // for why 5 is a documented judgment call, not a spec-given number.
  REPORTING_LOW_STOCK_THRESHOLD: z.coerce.number().int().positive().default(5),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${result.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  }
  return result.data;
}
