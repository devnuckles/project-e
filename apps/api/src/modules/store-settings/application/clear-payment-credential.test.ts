import { describe, expect, it } from "bun:test";
import type { CredentialDefinition } from "../domain/credential-registry";
import { ClearPaymentCredential } from "./clear-payment-credential";
import { SetPaymentCredential } from "./set-payment-credential";
import { FakeAuditLogRepository, FakeCredentialEncryptionService, FakeCredentialRepository } from "./testing/fakes";

const TEST_REGISTRY: readonly CredentialDefinition[] = [
  { key: "pathao_client_secret", label: "Pathao client secret", description: "desc", provider: "pathao" },
];

describe("ClearPaymentCredential", () => {
  it("rejects a key that isn't in the registry", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new ClearPaymentCredential(repository, TEST_REGISTRY, auditLog);

    await expect(useCase.execute({ key: "unknown_key", actorId: "owner-1" })).rejects.toThrow();
    expect(auditLog.entries).toEqual([]);
  });

  it("removes a previously-set credential so it reports unset again", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const encryption = new FakeCredentialEncryptionService();
    const setUseCase = new SetPaymentCredential(repository, TEST_REGISTRY, encryption, auditLog);
    const clearUseCase = new ClearPaymentCredential(repository, TEST_REGISTRY, auditLog);

    await setUseCase.execute({ key: "pathao_client_secret", value: "real-secret", actorId: "owner-1" });
    expect(await repository.findByKey("pathao_client_secret")).not.toBeNull();

    await clearUseCase.execute({ key: "pathao_client_secret", actorId: "owner-1" });
    expect(await repository.findByKey("pathao_client_secret")).toBeNull();

    expect(auditLog.entries[1]).toEqual({
      actorType: "staff",
      actorId: "owner-1",
      action: "store_settings.credential_cleared",
      entityType: "payment_credential",
      entityId: "pathao_client_secret",
      before: { wasSet: true },
      after: { isSet: false },
    });
  });
});
