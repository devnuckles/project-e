import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { CredentialEncryptionService } from "../domain/ports/credential-encryption.service";

const ALGORITHM = "aes-256-gcm";

/**
 * specs/store-settings.md "Security notes" — same AES-256-GCM scheme and
 * iv.authTag.ciphertext (each base64, period-joined) wire format as
 * identity/infrastructure/otplib-totp.service.ts, keyed by a separate env
 * var (SETTINGS_CREDENTIAL_ENCRYPTION_KEY) so a key is never reused across
 * cryptographic purposes.
 */
@Injectable()
export class AesCredentialEncryptionService implements CredentialEncryptionService {
  private readonly encryptionKey: Buffer;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.encryptionKey = Buffer.from(config.getOrThrow<string>("SETTINGS_CREDENTIAL_ENCRYPTION_KEY"), "hex");
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ALGORITHM, this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv, authTag, encrypted].map((b) => b.toString("base64")).join(".");
  }

  decrypt(payload: string): string {
    const [ivB64, authTagB64, encryptedB64] = payload.split(".");
    const iv = Buffer.from(ivB64 ?? "", "base64");
    const authTag = Buffer.from(authTagB64 ?? "", "base64");
    const encrypted = Buffer.from(encryptedB64 ?? "", "base64");
    const decipher = createDecipheriv(ALGORITHM, this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  }
}
