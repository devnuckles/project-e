import { describe, expect, it } from "bun:test";
import type { CredentialDefinition } from "../domain/credential-registry";
import { ListPaymentCredentials, maskCredentialValue } from "./list-payment-credentials";
import { SetPaymentCredential } from "./set-payment-credential";
import { FakeAuditLogRepository, FakeCredentialEncryptionService, FakeCredentialRepository } from "./testing/fakes";

const TEST_REGISTRY: readonly CredentialDefinition[] = [
  { key: "sslcommerz_store_id", label: "SSLCommerz store ID", description: "desc", provider: "sslcommerz" },
  { key: "sslcommerz_store_password", label: "SSLCommerz password", description: "desc", provider: "sslcommerz" },
];

describe("maskCredentialValue", () => {
  it("keeps only the last 4 characters", () => {
    expect(maskCredentialValue("a-real-secret-1234")).toBe("•••• 1234");
  });

  it("fully masks a value of 4 characters or fewer", () => {
    expect(maskCredentialValue("abcd")).toBe("••••");
    expect(maskCredentialValue("ab")).toBe("••••");
  });
});

describe("ListPaymentCredentials — a saved secret must never appear in a GET response", () => {
  it("lists every registry key as unset before anything is saved", async () => {
    const useCase = new ListPaymentCredentials(
      new FakeCredentialRepository(),
      TEST_REGISTRY,
      new FakeCredentialEncryptionService()
    );

    const result = await useCase.execute();
    expect(result).toEqual([
      {
        key: "sslcommerz_store_id",
        label: "SSLCommerz store ID",
        description: "desc",
        provider: "sslcommerz",
        isSet: false,
        maskedValue: null,
        updatedAt: null,
        updatedBy: null,
      },
      {
        key: "sslcommerz_store_password",
        label: "SSLCommerz password",
        description: "desc",
        provider: "sslcommerz",
        isSet: false,
        maskedValue: null,
        updatedAt: null,
        updatedBy: null,
      },
    ]);
  });

  it("never returns the real plaintext or ciphertext value after it is saved — only a mask", async () => {
    const repository = new FakeCredentialRepository();
    const auditLog = new FakeAuditLogRepository();
    const encryption = new FakeCredentialEncryptionService();
    const setUseCase = new SetPaymentCredential(repository, TEST_REGISTRY, encryption, auditLog);
    const listUseCase = new ListPaymentCredentials(repository, TEST_REGISTRY, encryption);

    const realSecret = "super-secret-store-id-9999";
    await setUseCase.execute({ key: "sslcommerz_store_id", value: realSecret, actorId: "owner-1" });

    const result = await listUseCase.execute();
    const entry = result.find((r) => r.key === "sslcommerz_store_id");
    expect(entry?.isSet).toBe(true);
    expect(entry?.maskedValue).toBe("•••• 9999");

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(realSecret);
    expect(serialized).not.toContain(`enc:${realSecret}`);
  });
});
