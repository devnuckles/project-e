import { DomainError } from "../../shared/domain/domain-error";

/** Same response for "wrong password" and "no such account" — no enumeration. */
export class InvalidCredentialsError extends DomainError {
  readonly code = "INVALID_CREDENTIALS";
  constructor() {
    super("Invalid credentials.");
  }
}

export class AccountLockedError extends DomainError {
  readonly code = "ACCOUNT_LOCKED";
  constructor() {
    super("Too many attempts. Try again later.");
  }
}

export class TotpRequiredError extends DomainError {
  readonly code = "TOTP_REQUIRED";
  constructor() {
    super("A TOTP code is required to complete login.");
  }
}

export class TotpSetupRequiredError extends DomainError {
  readonly code = "TOTP_SETUP_REQUIRED";
  constructor() {
    super("TOTP enrollment is required before a session can be issued.");
  }
}

export class InvalidTotpCodeError extends DomainError {
  readonly code = "INVALID_TOTP_CODE";
  constructor() {
    super("Invalid TOTP or backup code.");
  }
}

export class InvalidPendingLoginError extends DomainError {
  readonly code = "INVALID_PENDING_LOGIN";
  constructor() {
    super("This login attempt has expired or is invalid. Start over.");
  }
}

export class InvalidRefreshTokenError extends DomainError {
  readonly code = "INVALID_REFRESH_TOKEN";
  constructor() {
    super("Session expired. Please log in again.");
  }
}

/**
 * A refresh token whose `replaced_by` is already set was presented again —
 * the standard signal of a stolen token being replayed (specs/auth.md's
 * Edge cases). The entire token family has already been revoked by the time
 * this is thrown.
 */
export class RefreshReuseDetectedError extends DomainError {
  readonly code = "REFRESH_REUSE_DETECTED";
  constructor() {
    super("Session expired. Please log in again.");
  }
}

export class InvalidOtpCodeError extends DomainError {
  readonly code = "INVALID_OTP_CODE";
  constructor() {
    super("Invalid or expired code.");
  }
}

export class InvalidCaptchaError extends DomainError {
  readonly code = "INVALID_CAPTCHA";
  constructor() {
    super("Incorrect captcha answer. Try again.");
  }
}
