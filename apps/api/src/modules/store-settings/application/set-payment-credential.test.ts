import { describe, expect, it } from "bun:test";
import type { CredentialDefinition } from "../domain/credential-registry";
import { SetPaymentCredential } from "./set-payment-credential";
import { FakeAuditLogRepository, FakeCredentialEncryptionService, FakeCredentialRepository } from "./testing/fakes";

const TEST_REGISTRY: readonly CredentialDefinition[] = [
  { key: "steadfast_api_key", label: "Steadfast API key", description: "desc", provider: "steadfast" },
];

describe("SetPaymentCredential", () => {
  it("rejects a key that isn't in the registry", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetPaymentCredential(repository, TEST_REGISTRY, new FakeCredentialEncryptionService(), auditLog);

    await expect(useCase.execute({ key: "unknown_key", value: "x", actorId: "owner-1" })).rejects.toThrow(
      'Unknown credential: "unknown_key".'
    );
    expect(await repository.findByKey("unknown_key")).toBeNull();
    expect(auditLog.entries).toEqual([]);
  });

  it("rejects a blank value — blank must never mean clear", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const useCase = new SetPaymentCredential(repository, TEST_REGISTRY, new FakeCredentialEncryptionService(), auditLog);

    await expect(useCase.execute({ key: "steadfast_api_key", value: "   ", actorId: "owner-1" })).rejects.toThrow();
    expect(await repository.findByKey("steadfast_api_key")).toBeNull();
    expect(auditLog.entries).toEqual([]);
  });

  it("encrypts the value before storing it and audit logs only booleans, never the value", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const encryption = new FakeCredentialEncryptionService();
    const useCase = new SetPaymentCredential(repository, TEST_REGISTRY, encryption, auditLog);

    await useCase.execute({ key: "steadfast_api_key", value: "real-secret-key", actorId: "owner-1" });

    const stored = await repository.findByKey("steadfast_api_key");
    expect(stored?.valueEncrypted).toBe("enc:real-secret-key");
    expect(stored?.valueEncrypted).not.toBe("real-secret-key");

    expect(auditLog.entries).toEqual([
      {
        actorType: "staff",
        actorId: "owner-1",
        action: "store_settings.credential_set",
        entityType: "payment_credential",
        entityId: "steadfast_api_key",
        before: { wasSet: false },
        after: { isSet: true },
      },
    ]);
    const serialized = JSON.stringify(auditLog.entries);
    expect(serialized).not.toContain("real-secret-key");
  });
});
