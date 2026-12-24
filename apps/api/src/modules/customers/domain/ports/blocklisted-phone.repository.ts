import type { BlocklistedPhone } from "../customers.types";

export interface AddBlocklistedPhoneInput {
  readonly phone: string;
  readonly reason: string;
  readonly createdBy: string;
}

/**
 * PRD "Customers → Blocklist (R1)". Owns the real store Ordering's
 * `PhoneBlocklist` port (ordering/domain/ports/phone-blocklist.ts) reads from
 * via `IsPhoneBlocked` — see customers.module.ts's docblock.
 */
export interface BlocklistedPhoneRepository {
  isBlocked(phone: string): Promise<boolean>;
  findByPhone(phone: string): Promise<BlocklistedPhone | null>;
  list(): Promise<readonly BlocklistedPhone[]>;
  add(input: AddBlocklistedPhoneInput): Promise<BlocklistedPhone>;
  /** Returns false if no row existed for this phone (caller surfaces NotFoundDomainError). */
  remove(phone: string): Promise<boolean>;
}
