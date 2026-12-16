import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { SessionTokens, StaffRole, SubjectType } from "../domain/identity.types";
import type { RefreshTokenRepository } from "../domain/ports/refresh-token.repository";
import type { TokenService } from "../domain/ports/token.service";
import { RefreshToken } from "../domain/refresh-token.entity";

export interface IssueSessionInput {
  readonly subjectType: SubjectType;
  readonly subjectId: string;
  readonly role: StaffRole | "customer";
  readonly tokenVersion: number;
  readonly mustReenrollTotp: boolean;
  readonly refreshTtlDays: number;
  readonly userAgent: string | null;
  readonly ip: string | null;
  readonly now: Date;
  /**
   * Pass the prior token's familyId when rotating, so the whole rotation
   * chain shares one family and reuse-detection's revokeFamily(familyId)
   * actually reaches the current, active descendant — not just the one
   * token that was replayed. Omit on a fresh login to start a new family.
   */
  readonly familyId?: string;
}

/**
 * Shared by every flow that ends in "the caller is now logged in" (staff
 * TOTP step, customer OTP verify, refresh). Not itself one of the spec's
 * endpoints — kept out of the per-endpoint use-case list on purpose so that
 * rule lives in exactly one place.
 */
@Injectable()
export class IssueSession {
  constructor(
    @Inject(IDENTITY_TOKENS.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService
  ) {}

  async execute(input: IssueSessionInput): Promise<SessionTokens> {
    const accessToken = this.tokens.signAccessToken({
      sub: input.subjectId,
      subjectType: input.subjectType,
      role: input.role,
      tokenVersion: input.tokenVersion,
      mustReenrollTotp: input.mustReenrollTotp,
    });

    const refreshTokenRaw = this.tokens.generateOpaqueToken();
    const refreshTokenExpiresAt = new Date(
      input.now.getTime() + input.refreshTtlDays * 24 * 60 * 60 * 1000
    );

    await this.refreshTokens.create(
      new RefreshToken({
        id: randomUUID(),
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        tokenHash: this.tokens.hashOpaqueToken(refreshTokenRaw),
        familyId: input.familyId ?? randomUUID(),
        issuedAt: input.now,
        expiresAt: refreshTokenExpiresAt,
        revokedAt: null,
        replacedBy: null,
        userAgent: input.userAgent,
        ip: input.ip,
      })
    );

    return { accessToken, refreshToken: refreshTokenRaw, refreshTokenExpiresAt };
  }
}
