import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Response } from "express";
import { randomUUID } from "node:crypto";
import { DomainError } from "../../modules/shared/domain/domain-error";

const DOMAIN_ERROR_STATUS: Record<string, HttpStatus> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  VALIDATION: HttpStatus.BAD_REQUEST,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  ACCOUNT_LOCKED: HttpStatus.TOO_MANY_REQUESTS,
  TOTP_REQUIRED: HttpStatus.UNAUTHORIZED,
  TOTP_SETUP_REQUIRED: HttpStatus.UNAUTHORIZED,
  INVALID_TOTP_CODE: HttpStatus.UNAUTHORIZED,
  INVALID_PENDING_LOGIN: HttpStatus.UNAUTHORIZED,
  INVALID_REFRESH_TOKEN: HttpStatus.UNAUTHORIZED,
  REFRESH_REUSE_DETECTED: HttpStatus.UNAUTHORIZED,
  INVALID_OTP_CODE: HttpStatus.UNAUTHORIZED,
  INVALID_CAPTCHA: HttpStatus.BAD_REQUEST,
  PUBLISH_BLOCKED: HttpStatus.CONFLICT,
  BRAND_NAME_BLOCKED: HttpStatus.CONFLICT,
  SKU_ALREADY_EXISTS: HttpStatus.CONFLICT,
  SLUG_ALREADY_EXISTS: HttpStatus.CONFLICT,
  SLUG_IMMUTABLE: HttpStatus.CONFLICT,
  VARIANT_HAS_OPEN_RESERVATIONS: HttpStatus.CONFLICT,
  SIZE_CHART_IN_USE: HttpStatus.CONFLICT,
  SOLD_OUT: HttpStatus.CONFLICT,
  STOCK_BELOW_RESERVED: HttpStatus.CONFLICT,
  UNSUPPORTED_DELIVERY_ZONE: HttpStatus.UNPROCESSABLE_ENTITY,
  COD_NOT_AVAILABLE: HttpStatus.UNPROCESSABLE_ENTITY,
  ADVANCE_PAYMENT_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  VARIANT_NOT_PURCHASABLE: HttpStatus.UNPROCESSABLE_ENTITY,
  CONSENT_REQUIRED: HttpStatus.BAD_REQUEST,
  RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  ORDER_NOT_FOUND: HttpStatus.NOT_FOUND,
  ORDER_NOT_PAYABLE: HttpStatus.CONFLICT,
  FEATURE_DISABLED: HttpStatus.FORBIDDEN,
  UNSUPPORTED_MEDIA_TYPE: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  MEDIA_TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE,
  // specs/courier-booking.md
  ALREADY_BOOKED: HttpStatus.CONFLICT,
  ORDER_NOT_PACKED: HttpStatus.UNPROCESSABLE_ENTITY,
  UNKNOWN_DISTRICT_COURIER: HttpStatus.UNPROCESSABLE_ENTITY,
  COURIER_GATEWAY_ERROR: HttpStatus.BAD_GATEWAY,
  INVALID_WEBHOOK_TOKEN: HttpStatus.UNAUTHORIZED,
  // specs/coupons.md #3 — a rejected-but-not-malformed coupon attempt. 422
  // (not 400/404) is this codebase's existing precedent for exactly this
  // class of error (see UNSUPPORTED_DELIVERY_ZONE/COD_NOT_AVAILABLE/
  // ADVANCE_PAYMENT_REQUIRED above): the request itself was well-formed,
  // a business rule just said no, and the customer never sees any detail
  // beyond their own attempt's specific, non-enumerating reason.
  COUPON_NOT_FOUND: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_INACTIVE: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_OUTSIDE_VALIDITY_WINDOW: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_MIN_ORDER_NOT_MET: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_SCOPE_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_USAGE_LIMIT_REACHED: HttpStatus.UNPROCESSABLE_ENTITY,
  COUPON_PER_CUSTOMER_LIMIT_REACHED: HttpStatus.UNPROCESSABLE_ENTITY,
};

/**
 * Translates domain errors into HTTP responses and makes sure nothing
 * unexpected (a thrown Postgres error, a bug) ever reaches the client with
 * its real message/stack — those go to the server log only, keyed by a
 * request id the client can quote back when reporting an issue.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("UnhandledException");

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    if (exception instanceof DomainError) {
      const status = DOMAIN_ERROR_STATUS[exception.code] ?? HttpStatus.BAD_REQUEST;
      response.status(status).json({ statusCode: status, message: exception.message, code: exception.code });
      return;
    }

    const requestId = randomUUID();
    this.logger.error(`[${requestId}] ${exception instanceof Error ? exception.stack : String(exception)}`);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: "Internal server error.", requestId });
  }
}
