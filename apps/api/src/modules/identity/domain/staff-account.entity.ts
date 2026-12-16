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

  get role(): StaffRole {
    return this.props.role;
  }

  get active(): boolean {
    return this.props.active;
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
}
