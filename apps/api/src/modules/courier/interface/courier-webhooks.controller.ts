import { timingSafeEqual } from "node:crypto";
import { Body, Controller, HttpCode, HttpStatus, Inject, Logger, Post, Query, Req } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Request } from "express";
import type { RateLimiter } from "../../shared/domain/rate-limiter";
import { RATE_LIMITER } from "../../shared/rate-limiter.tokens";
import { RecordCourierWebhookHint } from "../application/record-courier-webhook-hint";
import { InvalidWebhookTokenError, WebhookRateLimitedError } from "../domain/courier.errors";
import { extractConsignmentId, extractEventIdOrHash } from "./webhook-payload.util";

/**
 * specs/courier-booking.md #9/#10, Security notes, test cases 7/8/9.
 *
 * Deliberately **no** `JwtAuthGuard`/`RolesGuard` — couriers aren't staff
 * accounts. Trust is instead:
 *   - rate-limited per IP (Security notes: "webhook endpoints are
 *     rate-limited and payload-size-limited" — the payload-size limit is
 *     the app's global body-parser default, not configured per-route here);
 *   - Steadfast: a bearer token carried on the callback URL itself (#10),
 *     checked with `crypto.timingSafeEqual` — never `===`, which leaks
 *     timing information proportional to how many leading bytes match;
 *   - Pathao: signing scheme unconfirmed ("Judgment calls locked in for
 *     this build"), so this endpoint accepts any request but, exactly like
 *     the verified Steadfast path, never lets the payload do anything more
 *     than queue a "refresh to confirm" hint (#9) — the actual defense in
 *     depth is architectural (RecordCourierWebhookHint never writes order
 *     status), not this endpoint's own verification.
 *
 * Every inbound call is logged via RecordCourierWebhookHint regardless of
 * which courier sent it, deduped by (courier, event_id_or_hash).
 */
@ApiExcludeController()
@Controller("webhooks")
export class CourierWebhooksController {
  private readonly logger = new Logger(CourierWebhooksController.name);

  constructor(
    private readonly recordCourierWebhookHint: RecordCourierWebhookHint,
    @Inject(RATE_LIMITER) private readonly rateLimiter: RateLimiter,
    private readonly config: ConfigService
  ) {}

  @Post("pathao")
  @HttpCode(HttpStatus.OK)
  async pathao(@Body() payload: Record<string, unknown>, @Req() req: Request): Promise<{ received: true }> {
    await this.enforceRateLimit("pathao", req);
    this.logger.log("Received a Pathao webhook call (unconfirmed signing scheme — treated as a hint only).");
    await this.recordCourierWebhookHint.execute({
      courier: "pathao",
      eventIdOrHash: extractEventIdOrHash(payload),
      consignmentId: extractConsignmentId(payload),
      payload,
      now: new Date(),
    });
    return { received: true };
  }

  @Post("steadfast")
  @HttpCode(HttpStatus.OK)
  async steadfast(
    @Body() payload: Record<string, unknown>,
    @Query("token") token: string | undefined,
    @Req() req: Request
  ): Promise<{ received: true }> {
    await this.enforceRateLimit("steadfast", req);
    this.verifySteadfastToken(token);
    await this.recordCourierWebhookHint.execute({
      courier: "steadfast",
      eventIdOrHash: extractEventIdOrHash(payload),
      consignmentId: extractConsignmentId(payload),
      payload,
      now: new Date(),
    });
    return { received: true };
  }

  private async enforceRateLimit(courier: "pathao" | "steadfast", req: Request): Promise<void> {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const allowed = await this.rateLimiter.consume(
      `courier-webhook:${courier}:ip:${ip}`,
      {
        max: Number(this.config.get("COURIER_WEBHOOK_RATE_LIMIT_MAX_ATTEMPTS", "60")),
        windowSeconds: Number(this.config.get("COURIER_WEBHOOK_RATE_LIMIT_WINDOW_MINUTES", "1")) * 60,
      },
      new Date()
    );
    if (!allowed) {
      throw new WebhookRateLimitedError();
    }
  }

  private verifySteadfastToken(token: string | undefined): void {
    const expected = Buffer.from(this.config.getOrThrow<string>("STEADFAST_WEBHOOK_TOKEN"));
    const provided = Buffer.from(token ?? "");
    const valid = expected.length === provided.length && timingSafeEqual(expected, provided);
    if (!valid) {
      this.logger.warn("Rejected a Steadfast webhook call with an invalid or missing token.");
      throw new InvalidWebhookTokenError();
    }
  }
}
