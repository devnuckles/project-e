import type { StaffRole } from "../identity.types";
import type { StaffAccount } from "../staff-account.entity";

export interface StaffAccountRepository {
  findByIdentifier(identifier: string): Promise<StaffAccount | null>;
  findById(id: string): Promise<StaffAccount | null>;
  /** specs/staff-management.md #2 — every staff account, newest first. */
  findAll(): Promise<StaffAccount[]>;
  save(account: StaffAccount): Promise<void>;
  /** specs/staff-management.md #1. Rejects with a unique-constraint-backed conflict (email/phone already in use). */
  insert(account: StaffAccount): Promise<void>;
  /**
   * specs/staff-management.md #3, Edge cases: atomic
   * `UPDATE ... SET role = $2, token_version = token_version + 1 WHERE id = $1`
   * — never read-modify-write on tokenVersion. Returns null if no such id.
   */
  changeRole(id: string, newRole: StaffRole): Promise<StaffAccount | null>;
  /**
   * specs/staff-management.md #4/#5. `bumpTokenVersion` is true for
   * deactivate, false for reactivate. Returns null if no such id.
   */
  setActive(id: string, active: boolean, bumpTokenVersion: boolean): Promise<StaffAccount | null>;
  /**
   * specs/staff-management.md #6: atomically clears
   * totp_secret_encrypted/totp_enabled/backup_code_hashes and bumps
   * token_version. Returns null if no such id.
   */
  resetTotp(id: string): Promise<StaffAccount | null>;
}
