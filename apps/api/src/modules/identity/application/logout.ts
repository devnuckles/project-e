import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY } from "../../shared/audit-log.tokens";
import type { AuditLogRepository } from "../../shared/domain/audit-log.entity";
import { IDENTITY_TOKENS } from "../identity.tokens";
import type { RefreshTokenRepository } from "../domain/ports/refresh-token.repository";
import type { TokenService } from "../domain/ports/token.service";

export interface LogoutInput {
  readonly refreshToken: string;
  readonly now: Date;
}

/** specs/auth.md #7. Revoking a token that's already gone is a no-op, not an error. */
@Injectable()
export class Logout {
  constructor(
    @Inject(IDENTITY_TOKENS.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLog: AuditLogRepository
  ) {}

  async execute(input: LogoutInput): Promise<void> {
    const existing = await this.refreshTokens.findByTokenHash(this.tokens.hashOpaqueToken(input.refreshToken));
    if (!existing || existing.isRevoked()) {
      return;
    }

    await this.refreshTokens.markRevoked(existing.id, input.now);
    await this.auditLog.record({
      actorType: existing.subjectType,
      actorId: existing.subjectId,
      action: "auth.logged_out",
      entityType: "refresh_token",
      entityId: existing.id,
      before: null,
      after: null,
    });
  }
}
