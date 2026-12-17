import { Inject, Injectable } from "@nestjs/common";
import { IDENTITY_TOKENS } from "../identity.tokens";
import { InvalidPendingLoginError } from "../domain/identity.errors";
import type { StaffAccountRepository } from "../domain/ports/staff-account.repository";
import type { TokenService } from "../domain/ports/token.service";
import { EnrollTotp, type EnrollTotpResult } from "./enroll-totp";

export interface StartTotpSetupInput {
  readonly pendingLoginToken: string;
}

/**
 * Bug fix: first-time TOTP enrollment had no reachable path. The
 * requires_totp_setup branch of staff-login-password-step.ts (specs/auth.md
 * #2, #5, Test case 1) hands the client only a pendingLoginToken — no
 * access token exists yet, so the JwtAuthGuard-protected
 * POST /auth/staff/totp/enroll can never be reached from there.
 *
 * This resolves the pendingLoginToken the same way staff-login-totp-step.ts
 * does, then delegates to EnrollTotp's existing core logic (already keyed
 * by staffAccountId, not CurrentUser) rather than duplicating secret/backup
 * code generation.
 *
 * Any failure to resolve a usable account — bad/expired token, inactive
 * account, or an account that has already completed enrollment (e.g. a
 * replayed or racing pendingLoginToken) — fails with the same
 * InvalidPendingLoginError used by staff-login-totp-step.ts, so a caller
 * learns nothing about which of those is true (no-enumeration discipline,
 * matching DUMMY_HASH_FOR_TIMING_PARITY's intent elsewhere in this module).
 */
@Injectable()
export class StartTotpSetup {
  constructor(
    @Inject(IDENTITY_TOKENS.TokenService) private readonly tokens: TokenService,
    @Inject(IDENTITY_TOKENS.StaffAccountRepository) private readonly staffAccounts: StaffAccountRepository,
    private readonly enrollTotp: EnrollTotp
  ) {}

  async execute(input: StartTotpSetupInput): Promise<EnrollTotpResult> {
    const pending = this.tokens.verifyPendingLoginToken(input.pendingLoginToken);
    if (!pending) {
      throw new InvalidPendingLoginError();
    }

    const account = await this.staffAccounts.findById(pending.staffAccountId);
    if (!account || !account.active || account.totpEnabled) {
      throw new InvalidPendingLoginError();
    }

    return this.enrollTotp.execute({ staffAccountId: account.id, accountLabel: account.id });
  }
}
