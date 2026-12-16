import type { SubjectType } from "./identity.types";

export interface RefreshTokenProps {
  readonly id: string;
  readonly subjectType: SubjectType;
  readonly subjectId: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly issuedAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly replacedBy: string | null;
  readonly userAgent: string | null;
  readonly ip: string | null;
}

/**
 * One row per issued refresh token, chained by familyId across rotations
 * (specs/auth.md's Data section, and #14's note that R2's session-listing
 * UI only needs to read this shape, not change it).
 */
export class RefreshToken {
  constructor(private readonly props: RefreshTokenProps) {}

  get id(): string {
    return this.props.id;
  }

  get subjectType(): SubjectType {
    return this.props.subjectType;
  }

  get subjectId(): string {
    return this.props.subjectId;
  }

  get familyId(): string {
    return this.props.familyId;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  get revokedAt(): Date | null {
    return this.props.revokedAt;
  }

  get replacedBy(): string | null {
    return this.props.replacedBy;
  }

  isExpired(now: Date): boolean {
    return now.getTime() >= this.props.expiresAt.getTime();
  }

  /** A token already rotated away (replacedBy set) being presented again is reuse. */
  wasAlreadyRotated(): boolean {
    return this.props.replacedBy !== null;
  }

  isRevoked(): boolean {
    return this.props.revokedAt !== null;
  }

  isUsable(now: Date): boolean {
    return !this.isExpired(now) && !this.isRevoked() && !this.wasAlreadyRotated();
  }

  toProps(): RefreshTokenProps {
    return { ...this.props };
  }
}
