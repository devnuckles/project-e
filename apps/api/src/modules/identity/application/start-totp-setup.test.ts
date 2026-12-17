import { describe, expect, it } from "bun:test";
import { StartTotpSetup } from "./start-totp-setup";
import { EnrollTotp } from "./enroll-totp";
import { InvalidPendingLoginError } from "../domain/identity.errors";
import {
  FakePasswordHasher,
  FakeStaffAccountRepository,
  FakeTokenService,
  FakeTotpService,
  buildStaffAccount,
} from "./testing/fakes";

function setup() {
  const staffAccounts = new FakeStaffAccountRepository();
  const tokens = new FakeTokenService();
  const enrollTotp = new EnrollTotp(staffAccounts, new FakeTotpService(), new FakePasswordHasher());
  const useCase = new StartTotpSetup(tokens, staffAccounts, enrollTotp);
  return { staffAccounts, tokens, useCase };
}

describe("StartTotpSetup", () => {
  it("rejects a pending-login token that doesn't verify", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ pendingLoginToken: "garbage" })).rejects.toThrow(InvalidPendingLoginError);
  });

  it("rejects a pending-login token for an inactive account", async () => {
    const { staffAccounts, tokens, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner", active: false }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    await expect(useCase.execute({ pendingLoginToken })).rejects.toThrow(InvalidPendingLoginError);
  });

  it("rejects a pending-login token for an account that already has TOTP enabled (no re-enrollment bypass)", async () => {
    const { staffAccounts, tokens, useCase } = setup();
    staffAccounts.seed(
      buildStaffAccount({ id: "owner-1", role: "owner", totpEnabled: true, totpSecretEncrypted: "secret" })
    );
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });
    await expect(useCase.execute({ pendingLoginToken })).rejects.toThrow(InvalidPendingLoginError);
  });

  it("generates a TOTP secret and backup codes for a first-time enrollment", async () => {
    const { staffAccounts, tokens, useCase } = setup();
    staffAccounts.seed(buildStaffAccount({ id: "owner-1", role: "owner" }));
    const pendingLoginToken = tokens.signPendingLoginToken({ staffAccountId: "owner-1" });

    const result = await useCase.execute({ pendingLoginToken });

    expect(result.otpauthUri).toContain("owner-1");
    expect(result.backupCodes).toHaveLength(10);

    const updated = await staffAccounts.findById("owner-1");
    expect(updated?.totpSecretEncrypted).not.toBeNull();
    expect(updated?.totpEnabled).toBe(false);
  });
});
