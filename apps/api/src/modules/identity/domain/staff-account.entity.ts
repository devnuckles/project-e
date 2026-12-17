import type { StaffRole } from "./identity.types";
import { ROLES_WITH_MANDATORY_TOTP } from "./identity.types";

export interface StaffAccountProps {
  readonly id: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly passwordHash: string;
  readonly role: StaffRole;
  readonly totpSecretEncrypted: string | null;
  readonly totpEnabled: boolean;
  readonly backupCodeHashes: readonly string[];
  readonly tokenVersion: number;
  readonly active: boolean;
  readonly mustReenrollTotp: boolean;
  readonly createdAt: Date;
}

/**
 * Identity's aggregate root for a staff member. Mutations return a new
 * props object rather than mutating in place — the repository adapter owns
 * translating that into an UPDATE; the entity itself never touches SQL.
 */
export class StaffAccount {
  constructor(private props: StaffAccountProps) {}

  get id(): string {
    return this.props.id;
  }

  get email(): string | null {
    return this.props.email;
  }

  get phone(): string | null {
    return this.props.phone;
  }

  get role(): StaffRole {
    return this.props.role;
  }

  get active(): boolean {
    return this.props.active;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get totpEnabled(): boolean {
    return this.props.totpEnabled;
  }

  get totpSecretEncrypted(): string | null {
    return this.props.totpSecretEncrypted;
  }

  get backupCodeHashes(): readonly string[] {
    return this.props.backupCodeHashes;
  }

  get tokenVersion(): number {
    return this.props.tokenVersion;
  }

  get mustReenrollTotp(): boolean {
    return this.props.mustReenrollTotp;
  }

  requiresMandatoryTotp(): boolean {
    return ROLES_WITH_MANDATORY_TOTP.includes(this.props.role);
  }

  toProps(): StaffAccountProps {
    return { ...this.props };
  }

  withPendingTotpEnrollment(secretEncrypted: string, backupCodeHashes: readonly string[]): StaffAccount {
    return new StaffAccount({
      ...this.props,
      totpSecretEncrypted: secretEncrypted,
      totpEnabled: false,
      backupCodeHashes,
    });
  }

  withTotpConfirmed(): StaffAccount {
    return new StaffAccount({ ...this.props, totpEnabled: true, mustReenrollTotp: false });
  }

  withBackupCodeConsumed(remainingHashes: readonly string[]): StaffAccount {
    return new StaffAccount({
      ...this.props,
      backupCodeHashes: remainingHashes,
      mustReenrollTotp: true,
    });
  }

  /** Role change / deactivation / password change all bump this — specs/auth.md #8, #12. */
  withTokenVersionBumped(): StaffAccount {
    return new StaffAccount({ ...this.props, tokenVersion: this.props.tokenVersion + 1 });
  }

  withPasswordChanged(passwordHash: string): StaffAccount {
    return new StaffAccount({
      ...this.props,
      passwordHash,
      tokenVersion: this.props.tokenVersion + 1,
    });
  }

  /**
   * specs/staff-management.md #3: role change always bumps tokenVersion.
   * Used by the fake repository only — PgStaffAccountRepository performs
   * the real increment atomically in SQL (`token_version = token_version + 1`),
   * never via read-modify-write on an in-app value (spec's Edge cases).
   */
  withRoleChanged(role: StaffRole): StaffAccount {
    return new StaffAccount({ ...this.props, role, tokenVersion: this.props.tokenVersion + 1 });
  }

  /**
   * specs/staff-management.md #4/#5: deactivate bumps tokenVersion,
   * reactivate does not (no live sessions to kill on a deactivated account).
   */
  withActiveSet(active: boolean, bumpTokenVersion: boolean): StaffAccount {
    return new StaffAccount({
      ...this.props,
      active,
      tokenVersion: bumpTokenVersion ? this.props.tokenVersion + 1 : this.props.tokenVersion,
    });
  }

  /**
   * specs/staff-management.md #6: clears TOTP enrollment entirely (same
   * state as a brand-new account) and bumps tokenVersion. Not the same as
   * withBackupCodeConsumed — this is an Owner-forced reset, not a
   * self-service backup-code login, so mustReenrollTotp is left false:
   * the next login simply re-runs the normal first-time enrollment flow.
   */
  withTotpReset(): StaffAccount {
    return new StaffAccount({
      ...this.props,
      totpSecretEncrypted: null,
      totpEnabled: false,
      backupCodeHashes: [],
      mustReenrollTotp: false,
      tokenVersion: this.props.tokenVersion + 1,
    });
  }
}
