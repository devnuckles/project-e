import type { RefreshToken } from "../refresh-token.entity";

export interface RefreshTokenRepository {
  create(token: RefreshToken): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<RefreshToken | null>;
  /** Marks `tokenId` as rotated-away in favour of `replacementId`. */
  markRotated(tokenId: string, replacementId: string, now: Date): Promise<void>;
  markRevoked(tokenId: string, now: Date): Promise<void>;
  revokeFamily(familyId: string, now: Date): Promise<void>;
  revokeAllForSubject(subjectType: string, subjectId: string, now: Date): Promise<void>;
}
