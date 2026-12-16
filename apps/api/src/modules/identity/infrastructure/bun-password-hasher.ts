import { Injectable } from "@nestjs/common";
import type { PasswordHasher } from "../domain/ports/password-hasher";

/**
 * Bun ships a native argon2id implementation (`Bun.password`) — deliberately
 * used instead of the `argon2` npm package, which is a native binding with
 * uncertain Bun compatibility. See apps/api/README.md.
 */
@Injectable()
export class BunPasswordHasher implements PasswordHasher {
  async hash(plaintext: string): Promise<string> {
    return Bun.password.hash(plaintext, {
      algorithm: "argon2id",
      timeCost: 3,
      memoryCost: 65536, // 64 MB, per specs/auth.md #1 (proposed)
    });
  }

  async verify(plaintext: string, hash: string): Promise<boolean> {
    return Bun.password.verify(plaintext, hash);
  }
}
