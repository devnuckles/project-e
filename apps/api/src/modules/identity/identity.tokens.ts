export const IDENTITY_TOKENS = {
  StaffAccountRepository: Symbol("StaffAccountRepository"),
  RefreshTokenRepository: Symbol("RefreshTokenRepository"),
  OtpCodeRepository: Symbol("OtpCodeRepository"),
  PasswordHasher: Symbol("PasswordHasher"),
  SecretHasher: Symbol("SecretHasher"),
  TotpService: Symbol("TotpService"),
  TokenService: Symbol("TokenService"),
  SmsGateway: Symbol("SmsGateway"),
  RateLimiter: Symbol("RateLimiter"),
  Config: Symbol("IdentityConfig"),
} as const;
