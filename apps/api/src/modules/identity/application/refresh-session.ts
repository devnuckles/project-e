import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { InvalidRefreshTokenError, RefreshReuseDetectedError } from "../domain/identity.errors";
import type { RefreshTokenRepository } from "../domain/ports/refresh-token.repository";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TokenService } from "../domain/ports/token.service";
import type { IdentityConfig } from "./identity-config";
import { IssueSession } from "./issue-session";

export interface RefreshSessionInput {
  readonly refreshToken: string;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
}

export interface RefreshSessionResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}

/**
 * specs/auth.md #6 and its Edge cases' refresh-reuse handling. The reuse
 * check (`wasAlreadyRotated`) runs before the expiry/revoked checks so a
 * stolen-and-replayed token is caught even if it would otherwise still
 * look "valid" by expiry alone.
 */
@Injectable()
export class RefreshSession {
  constructor(
    @Inject(IDENTITY_TOKENS.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository,
    private readonly issueSession: IssueSession,
    @Inject(IDENTITY_TOKENS.Config) private readonly config: IdentityConfig
  ) {}

  async execute(input: RefreshSessionInput): Promise<RefreshSessionResult> {
    const tokenHash = this.tokens.hashOpaqueToken(input.refreshToken);
    const existing = await this.refreshTokens.findByTokenHash(tokenHash);

    if (!existing) {
      throw new InvalidRefreshTokenError();
    }

    if (existing.wasAlreadyRotated() || existing.isRevoked()) {
      await this.refreshTokens.revokeFamily(existing.familyId, input.now);
      await this.auditLog.record({
        actorType: existing.subjectType,
        actorId: existing.subjectId,
        action: "auth.refresh_reuse_detected",
        entityType: "refresh_token",
        entityId: existing.id,
        before: null,
        after: null,
      });
      throw new RefreshReuseDetectedError();
    }

    if (existing.isExpired(input.now)) {
      throw new InvalidRefreshTokenError();
    }

    let role: string = "customer";
    let tokenVersion = 0;
    let mustReenrollTotp = false;
    let refreshTtlDays = this.config.customerRefreshTtlDays;

    if (existing.subjectType === "staff") {
      const account = await this.staffAccounts.findById(existing.subjectId);
      if (!account || !account.active) {
        await this.refreshTokens.revokeFamily(existing.familyId, input.now);
        throw new InvalidRefreshTokenError();
      }
      role = account.role;
      tokenVersion = account.tokenVersion;
      mustReenrollTotp = account.mustReenrollTotp;
      refreshTtlDays = this.config.staffRefreshTtlDays;
    }

    const session = await this.issueSession.execute({
      subjectType: existing.subjectType,
      subjectId: existing.subjectId,
      role: role as never,
      tokenVersion,
      mustReenrollTotp,
      refreshTtlDays,
      userAgent: input.userAgent,
      ip: input.ip,
      now: input.now,
      familyId: existing.familyId,
    });

    // The new row is created by issueSession before we know its id here,
    // so we look it up by its (unique) hash to link the rotation chain.
    const created = await this.refreshTokens.findByTokenHash(this.tokens.hashOpaqueToken(session.refreshToken));
    await this.refreshTokens.markRotated(existing.id, created!.id, input.now);

    return session;
  }
}
