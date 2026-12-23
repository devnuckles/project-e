import { Injectable, Logger } from "@nestjs/common";
import type { SmsGateway } from "../domain/ports/sms-gateway";

/**
 * Stand-in until a real SMS aggregator is chosen (see the port's docblock).
 * Deliberately never logs the actual code — only that a send was
 * attempted — so this can't become a backdoor into the OTP flow via logs.
 */
@Injectable()
export class LoggingSmsGateway implements SmsGateway {
  private readonly logger = new Logger(LoggingSmsGateway.name);

  async sendOtp(phone: string): Promise<void> {
    this.logger.warn(`SMS gateway not configured — OTP not actually sent to ${maskPhone(phone)}.`);
  }

  async send(phone: string): Promise<void> {
    this.logger.warn(`SMS gateway not configured — message not actually sent to ${maskPhone(phone)}.`);
  }
}

function maskPhone(phone: string): string {
  return phone.length <= 4 ? "****" : `${"*".repeat(phone.length - 4)}${phone.slice(-4)}`;
}
