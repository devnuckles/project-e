import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { authenticator } from "otplib";
import type { GeneratedTotpSecret, TotpService } from "../domain/ports/totp.service";

const ALGORITHM = "aes-256-gcm";

/**
 * Wraps otplib with AES-256-GCM encryption-at-rest for the TOTP secret
 * (`totp_secret_encrypted`) and otplib's ±1 step window (specs/auth.md's
 * clock-drift edge case — otplib's default `window: 1` already matches).
 */
@Injectable()
export class OtplibTotpService implements TotpService {
  private readonly encryptionKey: Buffer;
  private readonly issuer: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.encryptionKey = Buffer.from(config.getOrThrow<string>("TOTP_SECRET_ENCRYPTION_KEY"), "hex");
    this.issuer = config.getOrThrow<string>("TOTP_ISSUER");
    authenticator.options = { window: 1 };
  }

  generateSecret(accountLabel: string): GeneratedTotpSecret {
    const secret = authenticator.generateSecret();
    const otpauthUri = authenticator.keyuri(accountLabel, this.issuer, secret);
    return { secretEncrypted: this.encrypt(secret), otpauthUri };
  }

  verify(secretEncrypted: string, code: string): boolean {
    const secret = this.decrypt(secretEncrypted);
    try {
      return authenticator.verify({ token: code, secret });
    } catch {
      return false;
    }
  }

  private encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ALGORITHM, this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv, authTag, encrypted].map((b) => b.toString("base64")).join(".");
  }

  private decrypt(payload: string): string {
    const [ivB64, authTagB64, encryptedB64] = payload.split(".");
    const iv = Buffer.from(ivB64 ?? "", "base64");
    const authTag = Buffer.from(authTagB64 ?? "", "base64");
    const encrypted = Buffer.from(encryptedB64 ?? "", "base64");
    const decipher = createDecipheriv(ALGORITHM, this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  }
}
