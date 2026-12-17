import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

/**
 * POST /payments/sslcommerz/ipn — deliberately minimal. Per
 * process-payment-webhook.ts's docblock, nothing else this payload might
 * claim (order id, amount, status) is ever trusted; `sessionKey` is only
 * used to look up *our own* record of which order a session belongs to,
 * and the actual payment verdict always comes from
 * `PaymentGateway.verifyTransaction`'s own server-to-server call, never
 * from this request body.
 */
export class PaymentIpnDto {
  @ApiProperty() @IsString() @MinLength(1) sessionKey!: string;
}
