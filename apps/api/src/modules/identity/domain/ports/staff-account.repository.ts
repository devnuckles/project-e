import type { StaffAccount } from "../staff-account.entity";

export interface StaffAccountRepository {
  findByIdentifier(identifier: string): Promise<StaffAccount | null>;
  findById(id: string): Promise<StaffAccount | null>;
  save(account: StaffAccount): Promise<void>;
}
