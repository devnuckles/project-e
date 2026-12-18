import { describe, expect, it } from "bun:test";
import { ConfigService } from "@nestjs/config";
import { AesCredentialEncryptionService } from "./aes-credential-encryption.service";

const TEST_KEY_HEX = "0".repeat(63) + "1"; // 64 hex chars = 32 bytes, deterministic for the test

function makeService(): AesCredentialEncryptionService {
  const config = new ConfigService({ SETTINGS_CREDENTIAL_ENCRYPTION_KEY: TEST_KEY_HEX });
  return new AesCredentialEncryptionService(config);
}

describe("AesCredentialEncryptionService", () => {
  it("round-trips a plaintext value", () => {
    const service = makeService();
    const ciphertext = service.encrypt("super-secret-value");
    expect(ciphertext).not.toContain("super-secret-value");
    expect(service.decrypt(ciphertext)).toBe("super-secret-value");
  });

  it("produces a different ciphertext each time (random IV) for the same plaintext", () => {
    const service = makeService();
    const first = service.encrypt("same-value");
    const second = service.encrypt("same-value");
    expect(first).not.toBe(second);
    expect(service.decrypt(first)).toBe("same-value");
    expect(service.decrypt(second)).toBe("same-value");
  });

  it("fails to decrypt a tampered ciphertext (GCM auth tag check)", () => {
    const service = makeService();
    const ciphertext = service.encrypt("super-secret-value");
    const [iv, authTag, body] = ciphertext.split(".");
    const tamperedBody = Buffer.from(body ?? "", "base64");
    tamperedBody[0] = (tamperedBody[0] ?? 0) ^ 0xff;
    const tampered = [iv, authTag, tamperedBody.toString("base64")].join(".");

    expect(() => service.decrypt(tampered)).toThrow();
  });
});
