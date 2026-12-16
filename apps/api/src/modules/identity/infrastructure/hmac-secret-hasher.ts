import { createHmac, timingSafeEqual } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { SecretHasher } from "../domain/ports/secret-hasher";

@Injectable()
export class HmacSecretHasher implements SecretHasher {
  private readonly key: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    // Deliberately a separate secret from TOTP_SECRET_ENCRYPTION_KEY — this
    // key is a keyed hash (HMAC) for OTP codes, that one an AES-256 key for
    // TOTP secrets; reusing one key across unrelated cryptographic purposes
    // is avoided on principle even though both are "just a server secret".
    this.key = config.getOrThrow<string>("OTP_CODE_HASH_SECRET");
  }

  hash(plaintext: string): string {
    return createHmac("sha256", this.key).update(plaintext).digest("hex");
  }

  verify(plaintext: string, hash: string): boolean {
    const expected = Buffer.from(this.hash(plaintext), "hex");
    const actual = Buffer.from(hash, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
}
