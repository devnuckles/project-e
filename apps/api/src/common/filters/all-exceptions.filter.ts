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
  // specs/courier-booking.md
  ALREADY_BOOKED: HttpStatus.CONFLICT,
  ORDER_NOT_PACKED: HttpStatus.UNPROCESSABLE_ENTITY,
  UNKNOWN_DISTRICT_COURIER: HttpStatus.UNPROCESSABLE_ENTITY,
  COURIER_GATEWAY_ERROR: HttpStatus.BAD_GATEWAY,
  INVALID_WEBHOOK_TOKEN: HttpStatus.UNAUTHORIZED,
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
