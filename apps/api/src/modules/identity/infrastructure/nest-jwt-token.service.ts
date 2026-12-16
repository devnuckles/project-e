import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService, type JwtSignOptions } from "@nestjs/jwt";
import type {
  AccessTokenClaims,
  PendingLoginClaims,
  TokenService,
} from "../domain/ports/token.service";

const PENDING_LOGIN_TTL_SECONDS = 5 * 60;

@Injectable()
export class NestJwtTokenService implements TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  signAccessToken(claims: AccessTokenClaims): string {
    return this.jwt.sign(
      { ...claims, typ: "access" },
      {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: this.config.get<string>(
          "JWT_ACCESS_EXPIRES_IN",
          "15m"
        ) as JwtSignOptions["expiresIn"],
      }
    );
  }

  verifyAccessToken(token: string): AccessTokenClaims | null {
    try {
      const payload = this.jwt.verify<AccessTokenClaims & { typ: string }>(token, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      });
      return payload.typ === "access" ? payload : null;
    } catch {
      return null;
    }
  }

  signPendingLoginToken(claims: PendingLoginClaims): string {
    return this.jwt.sign(
      { ...claims, typ: "pending_login" },
      {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: PENDING_LOGIN_TTL_SECONDS,
      }
    );
  }

  verifyPendingLoginToken(token: string): PendingLoginClaims | null {
    try {
      const payload = this.jwt.verify<PendingLoginClaims & { typ: string }>(token, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      });
      return payload.typ === "pending_login" ? { staffAccountId: payload.staffAccountId } : null;
    } catch {
      return null;
    }
  }

  generateOpaqueToken(): string {
    return randomBytes(32).toString("base64url");
  }

  hashOpaqueToken(token: string): string {
    // Refresh tokens are high-entropy (32 random bytes) and single-use —
    // a plain SHA-256 digest is the standard way to store a lookup-able
    // hash of a token this strong; no need for argon2id's deliberate slowness.
    return createHash("sha256").update(token).digest("hex");
  }
}
