import type { CustomerOtpCode } from "../customer-otp-code.entity";

export interface OtpCodeRepository {
  create(code: CustomerOtpCode): Promise<void>;
  findActiveByPhone(phone: string): Promise<CustomerOtpCode | null>;
  markConsumed(id: string, now: Date): Promise<void>;
  /** Supersedes any still-active code for `phone` so only one is ever valid. */
  invalidateActiveForPhone(phone: string, now: Date): Promise<void>;
}
